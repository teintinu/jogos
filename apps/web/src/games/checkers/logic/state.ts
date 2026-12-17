import type { PerfectGame } from '../../perfect';

/**
 * Damas brasileira (8×8) / internacional (10×10):
 * - peões andam 1 casa na diagonal para frente e capturam para frente e para trás;
 * - damas "voadoras" andam e capturam a qualquer distância;
 * - captura obrigatória, pela LEI DA MAIORIA (deve-se capturar o maior número de peças);
 * - peças capturadas só saem no fim do lance e não podem ser saltadas duas vezes;
 * - peão que termina o lance na última linha vira dama.
 * Empate: 20 lances seguidos só com damas e sem capturas.
 */

export type Piece = { owner: number; king: boolean } | null;

export interface CheckersMove {
  /** casas visitadas: origem, pousos intermediários e destino (índices r*n+c) */
  path: number[];
}

export interface CheckersState {
  n: number;
  board: Piece[];
  turn: number;
  /** lances consecutivos só de dama sem captura */
  quietKingMoves: number;
  winner: number | null | undefined;
  lastPath: number[] | null;
}

const DIAGS: [number, number][] = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

export const sizeOf = (variant: string) => (variant === 'internacional' ? 10 : 8);

/** Assento 0 (brancas) começa embaixo e sobe (direção -1). */
export const forward = (owner: number) => (owner === 0 ? -1 : 1);

function inside(n: number, r: number, c: number) {
  return r >= 0 && r < n && c >= 0 && c < n;
}

interface Seq {
  path: number[];
  captured: number[];
}

/** Sequências de captura a partir de `from` (recursivo, sem saltar a mesma peça duas vezes). */
function captureSeqs(
  s: CheckersState,
  board: Piece[],
  from: number,
  piece: NonNullable<Piece>,
  captured: number[],
): Seq[] {
  const { n } = s;
  const r0 = Math.floor(from / n);
  const c0 = from % n;
  const out: Seq[] = [];
  for (const [dr, dc] of DIAGS) {
    let r = r0 + dr;
    let c = c0 + dc;
    if (piece.king) {
      // anda sobre casas vazias até achar uma peça
      while (inside(n, r, c) && board[r * n + c] === null) {
        r += dr;
        c += dc;
      }
    }
    if (!inside(n, r, c)) continue;
    const mid = r * n + c;
    const target = board[mid];
    if (!target || target.owner === piece.owner || captured.includes(mid)) continue;
    // casas de pouso após a peça capturada
    let lr = r + dr;
    let lc = c + dc;
    while (inside(n, lr, lc) && board[lr * n + lc] === null) {
      const land = lr * n + lc;
      const next = [...captured, mid];
      const tmp = [...board];
      tmp[from] = null;
      tmp[land] = piece;
      const deeper = captureSeqs(s, tmp, land, piece, next);
      if (deeper.length)
        for (const d of deeper) out.push({ path: [from, ...d.path], captured: d.captured });
      else out.push({ path: [from, land], captured: next });
      if (!piece.king) break;
      lr += dr;
      lc += dc;
    }
  }
  return out;
}

function quietMoves(s: CheckersState, from: number, piece: NonNullable<Piece>): Seq[] {
  const { n, board } = s;
  const r0 = Math.floor(from / n);
  const c0 = from % n;
  const out: Seq[] = [];
  for (const [dr, dc] of DIAGS) {
    if (!piece.king && dr !== forward(piece.owner)) continue;
    let r = r0 + dr;
    let c = c0 + dc;
    while (inside(n, r, c) && board[r * n + c] === null) {
      out.push({ path: [from, r * n + c], captured: [] });
      if (!piece.king) break;
      r += dr;
      c += dc;
    }
  }
  return out;
}

/** Todos os lances legais (já aplicando a lei da maioria). */
export function legalSeqs(s: CheckersState): Seq[] {
  const captures: Seq[] = [];
  const quiet: Seq[] = [];
  s.board.forEach((p, i) => {
    if (!p || p.owner !== s.turn) return;
    captures.push(...captureSeqs(s, s.board, i, p, []));
    quiet.push(...quietMoves(s, i, p));
  });
  if (captures.length) {
    const max = Math.max(...captures.map((c) => c.captured.length));
    // remove duplicatas (mesmo caminho)
    const seen = new Set<string>();
    return captures
      .filter((c) => c.captured.length === max)
      .filter((c) => {
        const k = c.path.join(',');
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
  }
  return quiet;
}

export function initialBoard(n: number): Piece[] {
  const board: Piece[] = Array(n * n).fill(null);
  const rowsEach = n === 10 ? 4 : 3;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if ((r + c) % 2 === 0) continue; // casas escuras: (r+c) ímpar
      if (r < rowsEach) board[r * n + c] = { owner: 1, king: false };
      else if (r >= n - rowsEach) board[r * n + c] = { owner: 0, king: false };
    }
  }
  return board;
}

export const checkers: PerfectGame<CheckersState, CheckersMove> = {
  init(variant) {
    const n = sizeOf(variant);
    return {
      n,
      board: initialBoard(n),
      turn: 0,
      quietKingMoves: 0,
      winner: undefined,
      lastPath: null,
    };
  },
  apply(s, move) {
    if (s.winner !== undefined) throw new Error('Partida encerrada');
    if (!Array.isArray(move.path) || move.path.length < 2) throw new Error('Lance inválido');
    const key = move.path.join(',');
    const seq = legalSeqs(s).find((q) => q.path.join(',') === key);
    if (!seq) throw new Error('Lance ilegal');

    const board = [...s.board];
    const from = seq.path[0] as number;
    const to = seq.path.at(-1) as number;
    const piece = board[from] as NonNullable<Piece>;
    board[from] = null;
    for (const c of seq.captured) board[c] = null;
    const lastRow = piece.owner === 0 ? 0 : s.n - 1;
    const promote = !piece.king && Math.floor(to / s.n) === lastRow;
    board[to] = { owner: piece.owner, king: piece.king || promote };

    const quietKingMoves = piece.king && !seq.captured.length ? s.quietKingMoves + 1 : 0;
    const next: CheckersState = {
      ...s,
      board,
      turn: 1 - s.turn,
      quietKingMoves,
      lastPath: seq.path,
    };
    if (quietKingMoves >= 20) return { ...next, winner: null };
    if (!legalSeqs(next).length) return { ...next, winner: s.turn };
    return next;
  },
  toMove: (s) => s.turn,
  result: (s) => (s.winner === undefined ? undefined : { winner: s.winner }),
  legalMoves: (s) => (s.winner === undefined ? legalSeqs(s).map((q) => ({ path: q.path })) : []),
};
