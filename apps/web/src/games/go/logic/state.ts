import type { PerfectGame } from '../../perfect';

/**
 * Go com contagem por área (Tromp-Taylor): pedras + interseções vazias cercadas só por você.
 * Suicídio proibido; ko por superko posicional (não pode repetir posição anterior).
 * Dois passes seguidos encerram. Komi 6,5 para as brancas (assento 1). Pretas (assento 0) começam.
 * Observação: não há marcação manual de pedras mortas — capture-as antes de passar.
 */
export type GoMove = { type: 'place'; cell: number } | { type: 'pass' };

export interface GoState {
  n: number;
  board: (number | null)[];
  turn: number;
  captures: [number, number];
  passes: number;
  /** hashes de posições já ocorridas (superko) */
  history: string[];
  over: boolean;
  lastMove: GoMove | null;
}

export const KOMI = 6.5;

export function neighbors(n: number, i: number): number[] {
  const r = Math.floor(i / n);
  const c = i % n;
  const out: number[] = [];
  if (r > 0) out.push(i - n);
  if (r < n - 1) out.push(i + n);
  if (c > 0) out.push(i - 1);
  if (c < n - 1) out.push(i + 1);
  return out;
}

/** Grupo conectado e suas liberdades. */
export function group(n: number, board: (number | null)[], start: number) {
  const color = board[start];
  const stones: number[] = [];
  const libs = new Set<number>();
  const seen = new Set([start]);
  const stack = [start];
  while (stack.length) {
    const p = stack.pop() as number;
    stones.push(p);
    for (const q of neighbors(n, p)) {
      if (board[q] === null) libs.add(q);
      else if (board[q] === color && !seen.has(q)) {
        seen.add(q);
        stack.push(q);
      }
    }
  }
  return { stones, liberties: libs.size };
}

const hash = (board: (number | null)[]) => board.map((x) => (x === null ? '.' : x)).join('');

function tryPlace(
  s: GoState,
  cell: number,
): { board: (number | null)[]; captured: number } | string {
  if (!Number.isInteger(cell) || cell < 0 || cell >= s.board.length) return 'Ponto inválido';
  if (s.board[cell] !== null) return 'Ponto ocupado';
  const board = [...s.board];
  board[cell] = s.turn;
  let captured = 0;
  for (const q of neighbors(s.n, cell)) {
    if (board[q] === 1 - s.turn) {
      const g = group(s.n, board, q);
      if (g.liberties === 0) {
        for (const st of g.stones) board[st] = null;
        captured += g.stones.length;
      }
    }
  }
  if (group(s.n, board, cell).liberties === 0) return 'Suicídio não é permitido';
  if (s.history.includes(hash(board))) return 'Ko: posição repetida';
  return { board, captured };
}

/** Pontuação por área. */
export function score(s: GoState): [number, number] {
  const area: [number, number] = [0, 0];
  const seen = new Set<number>();
  s.board.forEach((x, i) => {
    if (x === 0 || x === 1) area[x] += 1;
    else if (!seen.has(i)) {
      // região vazia: pertence a quem for a única cor na borda
      const region: number[] = [];
      const borders = new Set<number>();
      const stack = [i];
      seen.add(i);
      while (stack.length) {
        const p = stack.pop() as number;
        region.push(p);
        for (const q of neighbors(s.n, p)) {
          const v = s.board[q];
          if (v === null) {
            if (!seen.has(q)) {
              seen.add(q);
              stack.push(q);
            }
          } else if (v !== undefined) borders.add(v);
        }
      }
      if (borders.size === 1) {
        const owner = [...borders][0] as 0 | 1;
        area[owner] += region.length;
      }
    }
  });
  return [area[0], area[1] + KOMI];
}

export const go: PerfectGame<GoState, GoMove> = {
  init(variant) {
    const n = [9, 13, 19].includes(Number(variant)) ? Number(variant) : 9;
    const board = Array(n * n).fill(null);
    return {
      n,
      board,
      turn: 0,
      captures: [0, 0],
      passes: 0,
      history: [hash(board)],
      over: false,
      lastMove: null,
    };
  },
  apply(s, move) {
    if (s.over) throw new Error('Partida encerrada');
    if (move.type === 'pass') {
      const passes = s.passes + 1;
      return { ...s, turn: 1 - s.turn, passes, over: passes >= 2, lastMove: move };
    }
    const r = tryPlace(s, move.cell);
    if (typeof r === 'string') throw new Error(r);
    const captures: [number, number] = [...s.captures];
    captures[s.turn as 0 | 1] += r.captured;
    return {
      ...s,
      board: r.board,
      turn: 1 - s.turn,
      captures,
      passes: 0,
      history: [...s.history, hash(r.board)],
      lastMove: move,
    };
  },
  toMove: (s) => s.turn,
  result(s) {
    if (!s.over) return undefined;
    const [b, w] = score(s);
    return { winner: b > w ? 0 : 1 };
  },
  legalMoves(s) {
    if (s.over) return [];
    const out: GoMove[] = [{ type: 'pass' }];
    s.board.forEach((x, i) => {
      if (x === null && typeof tryPlace(s, i) !== 'string') out.push({ type: 'place', cell: i });
    });
    return out;
  },
};
