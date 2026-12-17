import type { PerfectGame } from '../../perfect';

export interface GomokuMove {
  cell: number;
}
export interface GomokuState {
  board: (number | null)[];
  turn: number;
  winner: number | null;
  line: number[] | null;
  full: boolean;
}

export const SIZE = 15;
const DIRS: [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

/** Maior sequência que passa por `idx` em cada direção. */
export function lineThrough(
  board: (number | null)[],
  idx: number,
  exact: boolean,
): number[] | null {
  const who = board[idx];
  if (who === null || who === undefined) return null;
  const r0 = Math.floor(idx / SIZE);
  const c0 = idx % SIZE;
  for (const [dr, dc] of DIRS) {
    const cells = [idx];
    for (const sign of [1, -1]) {
      let r = r0 + dr * sign;
      let c = c0 + dc * sign;
      while (r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[r * SIZE + c] === who) {
        cells.push(r * SIZE + c);
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (exact ? cells.length === 5 : cells.length >= 5) return cells;
  }
  return null;
}

export const gomoku: PerfectGame<GomokuState, GomokuMove> = {
  init() {
    return { board: Array(SIZE * SIZE).fill(null), turn: 0, winner: null, line: null, full: false };
  },
  apply(s, move, variant) {
    if (s.winner !== null || s.full) throw new Error('Partida encerrada');
    if (!Number.isInteger(move.cell) || move.cell < 0 || move.cell >= SIZE * SIZE)
      throw new Error('Casa inválida');
    if (s.board[move.cell] !== null) throw new Error('Casa ocupada');
    const board = [...s.board];
    board[move.cell] = s.turn;
    const line = lineThrough(board, move.cell, variant === 'exato');
    return {
      board,
      turn: 1 - s.turn,
      winner: line ? s.turn : null,
      line,
      full: board.every((x) => x !== null),
    };
  },
  toMove: (s) => s.turn,
  result(s) {
    if (s.winner !== null) return { winner: s.winner };
    if (s.full) return { winner: null };
    return undefined;
  },
  legalMoves(s) {
    const out: GomokuMove[] = [];
    s.board.forEach((x, i) => x === null && out.push({ cell: i }));
    return out;
  },
};
