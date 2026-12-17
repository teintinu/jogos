import type { PerfectGame } from '../../perfect';

export interface ReversiMove {
  cell: number;
}
export interface ReversiState {
  board: (number | null)[];
  turn: number;
  /** último jogador passou automaticamente */
  passed: boolean;
  over: boolean;
}

export const N = 8;
const DIRS = [-9, -8, -7, -1, 1, 7, 8, 9];

function step(cell: number, d: number): number {
  const r = Math.floor(cell / N);
  const c = cell % N;
  const dr = Math.round(d / N);
  const dc = d - dr * N;
  const nr = r + dr;
  const nc = c + dc;
  return nr >= 0 && nr < N && nc >= 0 && nc < N ? nr * N + nc : -1;
}

/** Peças viradas se `who` jogar em `cell`. */
export function flips(board: (number | null)[], cell: number, who: number): number[] {
  if (board[cell] !== null) return [];
  const out: number[] = [];
  for (const d of DIRS) {
    const line: number[] = [];
    let p = step(cell, d);
    while (p >= 0 && board[p] === 1 - who) {
      line.push(p);
      p = step(p, d);
    }
    if (p >= 0 && board[p] === who && line.length) out.push(...line);
  }
  return out;
}

export function movesFor(board: (number | null)[], who: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < N * N; i++) if (flips(board, i, who).length) out.push(i);
  return out;
}

export function count(board: (number | null)[]): [number, number] {
  let a = 0;
  let b = 0;
  for (const x of board) {
    if (x === 0) a++;
    else if (x === 1) b++;
  }
  return [a, b];
}

export const reversi: PerfectGame<ReversiState, ReversiMove> = {
  init() {
    const board: (number | null)[] = Array(N * N).fill(null);
    board[27] = 1;
    board[28] = 0;
    board[35] = 0;
    board[36] = 1;
    return { board, turn: 0, passed: false, over: false };
  },
  apply(s, move) {
    if (s.over) throw new Error('Partida encerrada');
    if (s.board[move.cell] !== null && s.board[move.cell] !== undefined)
      throw new Error('Casa ocupada');
    const f = flips(s.board, move.cell, s.turn);
    if (!f.length) throw new Error('Essa casa não vira nenhuma peça do adversário');
    const board = [...s.board];
    board[move.cell] = s.turn;
    for (const i of f) board[i] = s.turn;
    const opp = 1 - s.turn;
    if (movesFor(board, opp).length) return { board, turn: opp, passed: false, over: false };
    if (movesFor(board, s.turn).length) return { board, turn: s.turn, passed: true, over: false };
    return { board, turn: opp, passed: false, over: true };
  },
  toMove: (s) => s.turn,
  result(s) {
    if (!s.over) return undefined;
    const [a, b] = count(s.board);
    return { winner: a === b ? null : a > b ? 0 : 1 };
  },
  legalMoves(s) {
    return s.over ? [] : movesFor(s.board, s.turn).map((cell) => ({ cell }));
  },
};
