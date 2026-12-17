import type { PerfectGame } from '../../perfect';

/**
 * Trilha (Moinho de nove peças).
 * Pontos 0..23: três quadrados concêntricos (externo 0-7, médio 8-15, interno 16-23),
 * numerados em sentido horário a partir do canto superior esquerdo:
 *   0 1 2 / 7 · 3 / 6 5 4  (o mesmo para +8 e +16)
 */
export interface MorrisMove {
  /** null = colocação */
  from: number | null;
  to: number;
  /** peça do oponente removida (obrigatório quando forma trilha) */
  remove?: number;
}

export interface MorrisState {
  board: (number | null)[];
  turn: number;
  /** peças ainda para colocar por assento */
  inHand: [number, number];
  /** plies sem captura (empate em 100) */
  quiet: number;
  winner: number | null | undefined;
  lastMove: MorrisMove | null;
}

export const ADJ: number[][] = (() => {
  const adj: number[][] = Array.from({ length: 24 }, () => []);
  const link = (a: number, b: number) => {
    adj[a]?.push(b);
    adj[b]?.push(a);
  };
  for (let sq = 0; sq < 3; sq++) {
    const o = sq * 8;
    for (let i = 0; i < 8; i++) link(o + i, o + ((i + 1) % 8));
  }
  // ligações entre quadrados nos pontos médios (1,3,5,7)
  for (const m of [1, 3, 5, 7]) {
    link(m, m + 8);
    link(m + 8, m + 16);
  }
  return adj;
})();

export const MILLS: number[][] = (() => {
  const mills: number[][] = [];
  for (let sq = 0; sq < 3; sq++) {
    const o = sq * 8;
    mills.push(
      [o + 0, o + 1, o + 2],
      [o + 2, o + 3, o + 4],
      [o + 4, o + 5, o + 6],
      [o + 6, o + 7, o + 0],
    );
  }
  for (const m of [1, 3, 5, 7]) mills.push([m, m + 8, m + 16]);
  return mills;
})();

export function inMill(board: (number | null)[], p: number): boolean {
  const who = board[p];
  if (who === null || who === undefined) return false;
  return MILLS.some((m) => m.includes(p) && m.every((x) => board[x] === who));
}

export function piecesOf(board: (number | null)[], who: number): number {
  return board.filter((x) => x === who).length;
}

function removable(board: (number | null)[], opp: number): number[] {
  const all = board.flatMap((x, i) => (x === opp ? [i] : []));
  const free = all.filter((p) => !inMill(board, p));
  return free.length ? free : all;
}

function baseMoves(s: MorrisState): { from: number | null; to: number }[] {
  const me = s.turn;
  const out: { from: number | null; to: number }[] = [];
  const empties = s.board.flatMap((x, i) => (x === null ? [i] : []));
  if ((s.inHand[me as 0 | 1] ?? 0) > 0) return empties.map((to) => ({ from: null, to }));
  const flying = piecesOf(s.board, me) === 3;
  s.board.forEach((x, from) => {
    if (x !== me) return;
    const targets = flying ? empties : (ADJ[from] ?? []).filter((t) => s.board[t] === null);
    for (const to of targets) out.push({ from, to });
  });
  return out;
}

export function legal(s: MorrisState): MorrisMove[] {
  if (s.winner !== undefined) return [];
  const out: MorrisMove[] = [];
  for (const m of baseMoves(s)) {
    const board = [...s.board];
    if (m.from !== null) board[m.from] = null;
    board[m.to] = s.turn;
    if (inMill(board, m.to)) {
      for (const r of removable(board, 1 - s.turn)) out.push({ ...m, remove: r });
    } else out.push(m);
  }
  return out;
}

export const morris: PerfectGame<MorrisState, MorrisMove> = {
  init() {
    return {
      board: Array(24).fill(null),
      turn: 0,
      inHand: [9, 9],
      quiet: 0,
      winner: undefined,
      lastMove: null,
    };
  },
  apply(s, move) {
    const ok = legal(s).find(
      (m) =>
        m.from === (move.from ?? null) &&
        m.to === move.to &&
        (m.remove ?? null) === (move.remove ?? null),
    );
    if (!ok) throw new Error('Jogada inválida');
    const board = [...s.board];
    const inHand: [number, number] = [...s.inHand];
    if (ok.from === null) inHand[s.turn as 0 | 1] -= 1;
    else board[ok.from] = null;
    board[ok.to] = s.turn;
    if (ok.remove !== undefined) board[ok.remove] = null;
    const opp = 1 - s.turn;
    const next: MorrisState = {
      board,
      turn: opp,
      inHand,
      quiet: ok.remove !== undefined ? 0 : s.quiet + 1,
      winner: undefined,
      lastMove: ok,
    };
    const oppTotal = piecesOf(board, opp) + (inHand[opp as 0 | 1] ?? 0);
    if (oppTotal < 3) return { ...next, winner: s.turn };
    if (!baseMoves(next).length) return { ...next, winner: s.turn };
    if (next.quiet >= 100) return { ...next, winner: null };
    return next;
  },
  toMove: (s) => s.turn,
  result: (s) => (s.winner === undefined ? undefined : { winner: s.winner }),
  legalMoves: (s) => legal(s),
};

/** Coordenadas (0..6) de cada ponto para desenhar o tabuleiro. */
export const COORDS: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (let sq = 0; sq < 3; sq++) {
    const a = sq;
    const b = 6 - sq;
    const m = 3;
    out.push([a, a], [m, a], [b, a], [b, m], [b, b], [m, b], [a, b], [a, m]);
  }
  return out;
})();
