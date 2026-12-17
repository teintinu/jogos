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

/* ------------------------------------------------------------------ Caminho de Luz (Lights Out) */

export interface LightsPuzzle {
  size: number;
  /** Linha a linha, '1' = acesa, '0' = apagada. */
  initial: string;
}

export interface LightsProgress {
  board: string;
  moves: number;
  finished: boolean;
}

export interface LightsView {
  me: string;
  players: string[];
  puzzle: LightsPuzzle;
  progress: Record<string, LightsProgress>;
  winnerId: string | null;
}

export type LightsAction = { type: 'toggle'; cell: number };

export function lightsSolved(board: string): boolean {
  return !board.includes('0');
}

/** Alterna a casa e as quatro vizinhas ortogonais. */
export function lightsToggleBoard(size: number, board: string, cell: number): string {
  const cells = board.split('');
  const row = Math.floor(cell / size);
  const col = cell % size;
  const flip = (r: number, c: number) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    const i = r * size + c;
    cells[i] = cells[i] === '1' ? '0' : '1';
  };
  flip(row, col);
  flip(row - 1, col);
  flip(row + 1, col);
  flip(row, col - 1);
  flip(row, col + 1);
  return cells.join('');
}

/** Começa tudo aceso e embaralha com toques válidos: sempre tem solução. */
export function generateLightsPuzzle(
  size: number,
  scramble: number,
  rng: () => number,
): LightsPuzzle {
  let board = '1'.repeat(size * size);
  for (let i = 0; i < scramble; i++) {
    board = lightsToggleBoard(size, board, Math.floor(rng() * size * size));
  }
  if (lightsSolved(board)) board = lightsToggleBoard(size, board, Math.floor(rng() * size * size));
  return { size, initial: board };
}

/**
 * Resolve o Lights Out por eliminação de Gauss sobre GF(2).
 * Devolve as casas a tocar para acender tudo, ou [] quando não há solução.
 */
export function solveLights(size: number, board: string): number[] {
  const n = size * size;
  const rows: Uint8Array[] = [];
  for (let light = 0; light < n; light++) {
    const line = new Uint8Array(n + 1);
    const lr = Math.floor(light / size);
    const lc = light % size;
    for (const [dr, dc] of [
      [0, 0],
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ] as const) {
      const mr = lr + dr;
      const mc = lc + dc;
      if (mr >= 0 && mr < size && mc >= 0 && mc < size) line[mr * size + mc] = 1;
    }
    line[n] = board[light] === '0' ? 1 : 0;
    rows.push(line);
  }
  const pivotRow = new Array<number>(n).fill(-1);
  let rank = 0;
  for (let col = 0; col < n && rank < n; col++) {
    let pivot = -1;
    for (let i = rank; i < n; i++) {
      if (rows[i]?.[col]) {
        pivot = i;
        break;
      }
    }
    if (pivot < 0) continue;
    const temp = rows[rank] as Uint8Array;
    rows[rank] = rows[pivot] as Uint8Array;
    rows[pivot] = temp;
    const pivotRowData = rows[rank] as Uint8Array;
    for (let i = 0; i < n; i++) {
      if (i === rank) continue;
      const current = rows[i] as Uint8Array;
      if (!current[col]) continue;
      for (let j = col; j <= n; j++) {
        current[j] = (current[j] ?? 0) ^ (pivotRowData[j] ?? 0);
      }
    }
    pivotRow[col] = rank;
    rank++;
  }
  for (let i = rank; i < n; i++) {
    if (rows[i]?.[n]) return [];
  }
  const moves: number[] = [];
  for (let col = 0; col < n; col++) {
    const pr = pivotRow[col] ?? -1;
    if (pr >= 0 && rows[pr]?.[n]) moves.push(col);
  }
  return moves;
}

/* ------------------------------------------------------------------ Conta-Gotas (jarras) */

export type JugsAction = { type: 'fill' | 'empty' | 'pour'; jug: 0 | 1 };

export interface JugsPuzzle {
  caps: [number, number];
  target: number;
  /** Menor número de operações para atingir o alvo (dica/desempate). */
  minMoves: number;
}

export interface JugsProgress {
  amounts: [number, number];
  moves: number;
  finished: boolean;
}

export interface JugsView {
  me: string;
  players: string[];
  puzzle: JugsPuzzle;
  progress: Record<string, JugsProgress>;
  winnerId: string | null;
}

export const JUGS_PRESETS: Record<string, { caps: [number, number]; target: number }> = {
  classico: { caps: [3, 5], target: 4 },
  desafio: { caps: [5, 7], target: 6 },
};

export function jugsPreset(variant: string): { caps: [number, number]; target: number } {
  return (
    JUGS_PRESETS[variant] ?? (JUGS_PRESETS.classico as { caps: [number, number]; target: number })
  );
}

export function jugApply(
  caps: [number, number],
  amounts: [number, number],
  action: JugsAction,
): [number, number] {
  const [a, b] = amounts;
  if (action.type === 'fill') return action.jug === 0 ? [caps[0], b] : [a, caps[1]];
  if (action.type === 'empty') return action.jug === 0 ? [0, b] : [a, 0];
  // pour: da jarra informada para a outra
  if (action.jug === 0) {
    const moved = Math.min(a, caps[1] - b);
    return [a - moved, b + moved];
  }
  const moved = Math.min(b, caps[0] - a);
  return [a + moved, b - moved];
}

export function jugSolved(amounts: [number, number], target: number): boolean {
  return amounts[0] === target || amounts[1] === target;
}

/** BFS no espaço de estados (capacidades pequenas): menor número de operações. */
export function minJugMoves(caps: [number, number], target: number): number {
  const start: [number, number] = [0, 0];
  if (jugSolved(start, target)) return 0;
  const seen = new Set<number>([0]);
  let frontier: Array<{ amounts: [number, number]; moves: number }> = [
    { amounts: start, moves: 0 },
  ];
  while (frontier.length) {
    const next: Array<{ amounts: [number, number]; moves: number }> = [];
    for (const item of frontier) {
      for (const action of [
        { type: 'fill', jug: 0 },
        { type: 'fill', jug: 1 },
        { type: 'empty', jug: 0 },
        { type: 'empty', jug: 1 },
        { type: 'pour', jug: 0 },
        { type: 'pour', jug: 1 },
      ] as JugsAction[]) {
        const amounts = jugApply(caps, item.amounts, action);
        const key = amounts[1] * (caps[0] + 1) + amounts[0];
        if (seen.has(key)) continue;
        if (jugSolved(amounts, target)) return item.moves + 1;
        seen.add(key);
        next.push({ amounts, moves: item.moves + 1 });
      }
    }
    frontier = next;
  }
  return -1;
}

/** Uma ação que está num caminho mínimo até o alvo (usada como dica e nos testes). */
export function jugSolutionAction(
  caps: [number, number],
  amounts: [number, number],
  target: number,
): JugsAction | null {
  if (jugSolved(amounts, target)) return null;
  const allActions: JugsAction[] = [
    { type: 'fill', jug: 0 },
    { type: 'fill', jug: 1 },
    { type: 'empty', jug: 0 },
    { type: 'empty', jug: 1 },
    { type: 'pour', jug: 0 },
    { type: 'pour', jug: 1 },
  ];
  const keyOf = (a: [number, number]) => a[1] * (caps[0] + 1) + a[0];
  const parent = new Map<number, { prev: number; action: JugsAction }>();
  const queue: Array<[number, number]> = [amounts];
  const seen = new Set<number>([keyOf(amounts)]);
  let found: number | null = null;
  for (let head = 0; head < queue.length && found === null; head++) {
    const current = queue[head] as [number, number];
    for (const action of allActions) {
      const next = jugApply(caps, current, action);
      const key = keyOf(next);
      if (seen.has(key)) continue;
      seen.add(key);
      parent.set(key, { prev: keyOf(current), action });
      if (jugSolved(next, target)) {
        found = key;
        break;
      }
      queue.push(next);
    }
  }
  if (found === null) return null;
  let key = found;
  let first = parent.get(key)?.action ?? null;
  while (key !== keyOf(amounts)) {
    const entry = parent.get(key);
    if (!entry) break;
    first = entry.action;
    key = entry.prev;
  }
  return first;
}

/* ------------------------------------------------------------------ Diferenças */

export interface DifferencesPuzzle {
  size: number;
  left: string[];
  right: string[];
  /** Índices das casas diferentes. */
  diffs: number[];
}

export interface DifferencesProgress {
  found: number[];
  mistakes: number;
  finished: boolean;
}

export interface DifferencesView {
  me: string;
  players: string[];
  puzzle: DifferencesPuzzle;
  progress: Record<string, DifferencesProgress>;
  winnerId: string | null;
}

export type DifferencesAction = { type: 'find'; cell: number };

export const DIFF_SYMBOLS = ['🍎', '🍋', '🍇', '🍒', '🍑', '🥝', '🍉', '🫐', '🍊', '🥭'] as const;

export function generateDifferencesPuzzle(
  size: number,
  diffCount: number,
  rng: () => number,
): DifferencesPuzzle {
  const total = size * size;
  const left: string[] = [];
  for (let i = 0; i < total; i++) {
    left.push(DIFF_SYMBOLS[Math.floor(rng() * DIFF_SYMBOLS.length)] as string);
  }
  const right = [...left];
  const diffs: number[] = [];
  const attempts = Math.min(diffCount, total);
  let guard = 0;
  while (diffs.length < attempts && guard < total * 50) {
    guard++;
    const cell = Math.floor(rng() * total);
    if (diffs.includes(cell)) continue;
    const current = right[cell] as string;
    const choices = DIFF_SYMBOLS.filter((s) => s !== current);
    right[cell] = choices[Math.floor(rng() * choices.length)] as string;
    diffs.push(cell);
  }
  return { size, left, right, diffs: diffs.sort((a, b) => a - b) };
}

/* ------------------------------------------------------------------ Sequência de Cores (Simon) */

export const SIMON_COLORS = ['red', 'green', 'blue', 'yellow'] as const;
export type SimonColor = (typeof SIMON_COLORS)[number];

export interface SimonPuzzle {
  totalRounds: number;
  /** A rodada r usa os primeiros r+1 itens desta sequência. */
  sequence: SimonColor[];
}

export interface SimonProgress {
  /** Rodadas já completadas (0 = nenhuma). */
  round: number;
  /** Cores já digitadas na rodada atual. */
  input: SimonColor[];
  mistakes: number;
  finished: boolean;
}

export interface SimonView {
  me: string;
  players: string[];
  puzzle: SimonPuzzle;
  progress: Record<string, SimonProgress>;
  winnerId: string | null;
}

export type SimonAction = { type: 'press'; color: SimonColor };

export const SIMON_PRESETS: Record<string, number> = { '6': 6, '10': 10 };

export function generateSimon(variant: string, rng: () => number): SimonPuzzle {
  const totalRounds = SIMON_PRESETS[variant] ?? 6;
  const sequence: SimonColor[] = [];
  for (let i = 0; i < totalRounds; i++) {
    sequence.push(SIMON_COLORS[Math.floor(rng() * SIMON_COLORS.length)] as SimonColor);
  }
  return { totalRounds, sequence };
}
