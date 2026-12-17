import type { PerfectGame } from '../../perfect';

export interface C4Move {
  col: number;
}
export interface C4State {
  cols: number;
  rows: number;
  /** linha 0 = topo; null = vazio; 0/1 = assento */
  board: (number | null)[];
  turn: number;
  winner: number | null;
  line: number[] | null;
  full: boolean;
}

export function dims(variant: string) {
  return variant === 'large' ? { cols: 9, rows: 7 } : { cols: 7, rows: 6 };
}

const DIRS = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

function findLine(s: C4State, idx: number): number[] | null {
  const who = s.board[idx];
  if (who === null || who === undefined) return null;
  const r0 = Math.floor(idx / s.cols);
  const c0 = idx % s.cols;
  for (const [dr, dc] of DIRS as [number, number][]) {
    const cells = [idx];
    for (const sign of [1, -1]) {
      let r = r0 + dr * sign;
      let c = c0 + dc * sign;
      while (r >= 0 && r < s.rows && c >= 0 && c < s.cols && s.board[r * s.cols + c] === who) {
        cells.push(r * s.cols + c);
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (cells.length >= 4) return cells;
  }
  return null;
}

/** Linha onde a ficha cai na coluna (ou -1 se cheia). */
export function dropRow(s: C4State, col: number): number {
  for (let r = s.rows - 1; r >= 0; r--) if (s.board[r * s.cols + col] === null) return r;
  return -1;
}

export const connect4: PerfectGame<C4State, C4Move> = {
  init(variant) {
    const { cols, rows } = dims(variant);
    return {
      cols,
      rows,
      board: Array(cols * rows).fill(null),
      turn: 0,
      winner: null,
      line: null,
      full: false,
    };
  },
  apply(s, move) {
    if (s.winner !== null || s.full) throw new Error('Partida encerrada');
    if (!Number.isInteger(move.col) || move.col < 0 || move.col >= s.cols)
      throw new Error('Coluna inválida');
    const r = dropRow(s, move.col);
    if (r < 0) throw new Error('Coluna cheia');
    const board = [...s.board];
    const idx = r * s.cols + move.col;
    board[idx] = s.turn;
    const next: C4State = { ...s, board, turn: 1 - s.turn };
    const line = findLine(next, idx);
    return { ...next, line, winner: line ? s.turn : null, full: board.every((x) => x !== null) };
  },
  toMove: (s) => s.turn,
  result(s) {
    if (s.winner !== null) return { winner: s.winner };
    if (s.full) return { winner: null };
    return undefined;
  },
  legalMoves(s) {
    if (s.winner !== null) return [];
    const out: C4Move[] = [];
    for (let c = 0; c < s.cols; c++) if (s.board[c] === null) out.push({ col: c });
    return out;
  },
};
