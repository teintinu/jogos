/**
 * Puzzles de raciocínio/reflexo (jogados sozinho ou em duelo de tela dividida).
 *
 * Os dois jogos usam a mesma ideia: o servidor sorteia o puzzle (uma vez para a sala),
 * guarda o progresso de CADA jogador e envia a todos a visão com o puzzle + os progressos.
 * Assim cada um resolve o seu, vendo o outro em tempo real.
 */

/* ------------------------------------------------------------------ Setas Escapam */

export type ArrowDirection = 'up' | 'down' | 'left' | 'right';

export const ARROW_DIRECTION_LIST: ArrowDirection[] = ['up', 'down', 'left', 'right'];

export interface ArrowPiece {
  id: number;
  row: number;
  col: number;
  dir: ArrowDirection;
}

export interface ArrowPuzzle {
  size: number;
  /** Ordem de criação = ordem inversa de uma solução válida (ver `generateArrowPuzzle`). */
  arrows: ArrowPiece[];
}

export interface ArrowProgress {
  /** Ids das setas que já saíram do tabuleiro. */
  removed: number[];
  finished: boolean;
}

export interface ArrowView {
  me: string;
  players: string[];
  puzzle: ArrowPuzzle;
  progress: Record<string, ArrowProgress>;
  winnerId: string | null;
}

export type ArrowAction = { type: 'tap'; arrow: number };

export const ARROW_DELTA: Record<ArrowDirection, { dr: number; dc: number }> = {
  up: { dr: -1, dc: 0 },
  down: { dr: 1, dc: 0 },
  left: { dr: 0, dc: -1 },
  right: { dr: 0, dc: 1 },
};

/** Casas entre a seta e a borda na direção em que ela aponta (sem incluir a própria casa). */
export function arrowPath(puzzle: ArrowPuzzle, arrow: ArrowPiece): number[] {
  const { dr, dc } = ARROW_DELTA[arrow.dir];
  const cells: number[] = [];
  let r = arrow.row + dr;
  let c = arrow.col + dc;
  while (r >= 0 && r < puzzle.size && c >= 0 && c < puzzle.size) {
    cells.push(r * puzzle.size + c);
    r += dr;
    c += dc;
  }
  return cells;
}

/** A seta consegue sair? (nenhuma outra seta ainda no tabuleiro está no caminho até a borda) */
export function arrowCanExit(
  puzzle: ArrowPuzzle,
  arrowId: number,
  removed: readonly number[],
): boolean {
  const arrow = puzzle.arrows.find((a) => a.id === arrowId);
  if (!arrow) return false;
  const gone = new Set(removed);
  const blockers = new Set<number>();
  for (const other of puzzle.arrows) {
    if (!gone.has(other.id)) blockers.add(other.row * puzzle.size + other.col);
  }
  return arrowPath(puzzle, arrow).every((cell) => !blockers.has(cell));
}

/**
 * Gera um tabuleiro SEMPRE solucionável: cada seta nova é colocada com o caminho até a borda
 * vazio. Removendo na ordem inversa da criação, o caminho de cada uma está livre.
 */
export function generateArrowPuzzle(
  size: number,
  targetCount: number,
  rng: () => number,
): ArrowPuzzle {
  const occupied = new Set<number>();
  const arrows: ArrowPiece[] = [];
  const limit = Math.max(0, Math.min(targetCount, size * size));
  let attempts = 0;
  while (arrows.length < limit && attempts < limit * 300) {
    attempts++;
    const row = Math.floor(rng() * size);
    const col = Math.floor(rng() * size);
    const dir = ARROW_DIRECTION_LIST[
      Math.floor(rng() * ARROW_DIRECTION_LIST.length)
    ] as ArrowDirection;
    const cell = row * size + col;
    if (occupied.has(cell)) continue;
    const { dr, dc } = ARROW_DELTA[dir];
    let r = row + dr;
    let c = col + dc;
    let ok = true;
    while (r >= 0 && r < size && c >= 0 && c < size) {
      if (occupied.has(r * size + c)) {
        ok = false;
        break;
      }
      r += dr;
      c += dc;
    }
    if (!ok) continue;
    occupied.add(cell);
    arrows.push({ id: arrows.length, row, col, dir });
  }
  return { size, arrows };
}

/* ------------------------------------------------------------------ Números em Órbita */

export interface RingSpec {
  index: number;
  /** Raio como fração do meio-tabuleiro (0 = centro, 1 = borda). */
  radius: number;
  /** Graus por segundo (0 = parado, só o número 1 do centro). */
  speedDeg: number;
  direction: 1 | -1;
  /** Ângulo inicial em graus. */
  phaseDeg: number;
  /** Números do anel, em ordem ao redor do círculo (a partir do topo). */
  values: number[];
}

export interface RingsPuzzle {
  count: number;
  rings: RingSpec[];
}

export interface RingsProgress {
  /** Próximo número que o jogador precisa clicar (começa em 1). */
  next: number;
  mistakes: number;
  finished: boolean;
}

export interface RingsView {
  me: string;
  players: string[];
  puzzle: RingsPuzzle;
  progress: Record<string, RingsProgress>;
  winnerId: string | null;
}

export type RingsAction = { type: 'pick'; value: number };

export const RINGS_PRESETS = {
  '30': { count: 30, sizes: [5, 9, 15] },
  '50': { count: 50, sizes: [5, 10, 15, 19] },
} as const;

export type RingsVariant = keyof typeof RINGS_PRESETS;

export function ringsPreset(variant: string): (typeof RINGS_PRESETS)[RingsVariant] {
  return RINGS_PRESETS[variant as RingsVariant] ?? RINGS_PRESETS['30'];
}

/** Embaralha 2..count (Fisher–Yates com RNG injetável). */
export function shuffleRingNumbers(count: number, rng: () => number): number[] {
  const values: number[] = [];
  for (let n = 2; n <= count; n++) values.push(n);
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = values[i] as number;
    const b = values[j] as number;
    values[i] = b;
    values[j] = a;
  }
  return values;
}

export function generateRings(variant: string, rng: () => number): RingsPuzzle {
  const preset = ringsPreset(variant);
  const shuffled = shuffleRingNumbers(preset.count, rng);
  const movingRings = preset.sizes.length;
  const rings: RingSpec[] = [
    { index: 0, radius: 0, speedDeg: 0, direction: 1, phaseDeg: 0, values: [1] },
  ];
  let cursor = 0;
  preset.sizes.forEach((amount, i) => {
    const index = i + 1;
    const values = shuffled.slice(cursor, cursor + amount);
    cursor += amount;
    rings.push({
      index,
      radius: Number(((index / movingRings) * 0.92).toFixed(3)),
      speedDeg: Math.round((9 + rng() * 26) * 10) / 10,
      direction: rng() < 0.5 ? 1 : -1,
      phaseDeg: Math.round(rng() * 360),
      values,
    });
  });
  return { count: preset.count, rings };
}

/** Ângulo (graus) do anel depois de `elapsedMs` desde o início do puzzle. */
export function ringAngleAt(ring: RingSpec, elapsedMs: number): number {
  return ring.phaseDeg + ring.direction * ring.speedDeg * (elapsedMs / 1000);
}

/** Posição-base do número `index` (0 = topo) num anel com `count` números. */
export function ringBaseAngle(index: number, count: number): number {
  return -90 + (index * 360) / Math.max(1, count);
}
