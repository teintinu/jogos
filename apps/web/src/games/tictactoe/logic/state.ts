import type { MoveOutcome, MoveRecord } from '@jogos/shared';

export type Mark = 'X' | 'O';
export type Cell = Mark | null;
export interface TicTacToeMove {
  cell: number;
}

export interface TicTacToeState {
  board: Cell[];
  turn: Mark;
  /** Símbolo que alinhou três (null se ninguém). */
  lineOwner: Mark | null;
  line: number[] | null;
  full: boolean;
}

export const LINES: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export const initialState = (): TicTacToeState => ({
  board: Array(9).fill(null),
  turn: 'X',
  lineOwner: null,
  line: null,
  full: false,
});

export function isOver(s: TicTacToeState): boolean {
  return s.lineOwner !== null || s.full;
}

/** Redutor puro. Lança erro em jogada ilegal (o servidor NÃO valida — a validação é aqui). */
export function applyMove(s: TicTacToeState, move: TicTacToeMove): TicTacToeState {
  if (isOver(s)) throw new Error('Partida já terminou');
  if (!Number.isInteger(move.cell) || move.cell < 0 || move.cell > 8)
    throw new Error('Casa inválida');
  if (s.board[move.cell]) throw new Error('Casa ocupada');
  const board = [...s.board];
  board[move.cell] = s.turn;
  const line = LINES.find((l) => l.every((i) => board[i] === s.turn)) ?? null;
  return {
    board,
    turn: s.turn === 'X' ? 'O' : 'X',
    lineOwner: line ? s.turn : null,
    line,
    full: board.every(Boolean),
  };
}

/** Reconstrói o estado a partir do log de jogadas (event sourcing). Jogadas inválidas são ignoradas. */
export function replay(moves: MoveRecord[]): TicTacToeState {
  let s = initialState();
  for (const m of [...moves].sort((a, b) => a.turnNumber - b.turnNumber)) {
    try {
      s = applyMove(s, m.move as TicTacToeMove);
    } catch {
      // Jogada corrompida/maliciosa: ignora (o oponente verá o mesmo replay determinístico)
    }
  }
  return s;
}

/** Jogador 0 (criador) é X; jogador 1 é O. */
export function markOf(playerIndex: number): Mark {
  return playerIndex === 0 ? 'X' : 'O';
}

/** Vencedor em termos de símbolo, considerando a variante. */
export function winnerMark(s: TicTacToeState, variant: string): Mark | null {
  if (!s.lineOwner) return null;
  if (variant === 'misere') return s.lineOwner === 'X' ? 'O' : 'X';
  return s.lineOwner;
}

/** Calcula o outcome declarado ao servidor depois de uma jogada. */
export function outcomeAfter(s: TicTacToeState, playerIds: string[], variant: string): MoveOutcome {
  const idOf = (sym: Mark) => playerIds[sym === 'X' ? 0 : 1] ?? null;
  if (isOver(s)) {
    const w = winnerMark(s, variant);
    return { kind: 'finished', winnerId: w ? idOf(w) : null, reason: w ? 'normal' : 'draw' };
  }
  return { kind: 'next', nextPlayerId: idOf(s.turn) as string };
}
