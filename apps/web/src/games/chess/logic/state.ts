import type { PerfectGame } from '../../perfect';

/**
 * Xadrez completo (regras FIDE): roque, en passant, promoção, xeque-mate, afogamento,
 * 50 lances, repetição tripla e material insuficiente.
 *
 * Variante "Caracol" (Immortal Snail):
 * - Uma peça neutra e imortal (🐌) começa em d5. Ninguém pode capturá-la nem ocupar sua casa;
 *   ela bloqueia linhas como qualquer peça.
 * - Logo após CADA lance (duas vezes por rodada), o caracol anda exatamente 1 casa (como um rei)
 *   perseguindo o rei de quem acabou de jogar, pelo menor caminho (BFS desviando das peças).
 * - Se o caracol pisar na casa de um rei, o dono desse rei perde na hora.
 *
 * Índices: 0 = a8 … 7 = h8, 56 = a1 … 63 = h1. Assento 0 = brancas.
 */

export type Color = 'w' | 'b';
export type PieceType = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K';
export type Piece = `${Color}${PieceType}`;
export type Promotion = 'q' | 'r' | 'b' | 'n';

export interface ChessMove {
  from: string;
  to: string;
  promotion?: Promotion;
}

export type ChessEnd = 'checkmate' | 'stalemate' | 'snail' | 'fifty' | 'repetition' | 'material';

export interface ChessState {
  board: (Piece | null)[];
  turn: Color;
  castling: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean };
  ep: number | null;
  halfmove: number;
  fullmove: number;
  snail: number | null;
  /** chaves de posição (repetição tripla) */
  history: string[];
  /** lances em notação algébrica */
  san: string[];
  last: { from: number; to: number } | null;
  snailPath: { from: number; to: number } | null;
  end: { winner: 0 | 1 | null; reason: ChessEnd } | undefined;
}

export const SNAIL_START = sq('d5');
const PROMO: Record<Promotion, PieceType> = { q: 'Q', r: 'R', b: 'B', n: 'N' };

export function sq(name: string): number {
  const f = name.charCodeAt(0) - 97;
  const r = Number(name[1]);
  if (!(f >= 0 && f < 8 && r >= 1 && r <= 8)) return -1;
  return (8 - r) * 8 + f;
}
export function sqName(i: number): string {
  return `${String.fromCharCode(97 + (i % 8))}${8 - Math.floor(i / 8)}`;
}
const rowOf = (i: number) => Math.floor(i / 8);
const colOf = (i: number) => i % 8;
const colorOf = (p: Piece) => p[0] as Color;
const typeOf = (p: Piece) => p[1] as PieceType;
const opp = (c: Color): Color => (c === 'w' ? 'b' : 'w');

const KNIGHT: [number, number][] = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];
const KING: [number, number][] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];
const ROOK_D: [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];
const BISHOP_D: [number, number][] = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

const at = (r: number, c: number) => (r >= 0 && r < 8 && c >= 0 && c < 8 ? r * 8 + c : -1);

/** Casa ocupada por peça OU pelo caracol. */
function blocked(s: Pick<ChessState, 'board' | 'snail'>, i: number) {
  return s.board[i] !== null || s.snail === i;
}

/** `i` é atacada por alguma peça da cor `by`? (o caracol bloqueia linhas) */
export function attacked(s: Pick<ChessState, 'board' | 'snail'>, i: number, by: Color): boolean {
  const r = rowOf(i);
  const c = colOf(i);
  // peões
  const pr = by === 'w' ? r + 1 : r - 1;
  for (const dc of [-1, 1]) {
    const j = at(pr, c + dc);
    if (j >= 0 && s.board[j] === `${by}P`) return true;
  }
  for (const [dr, dc] of KNIGHT) {
    const j = at(r + dr, c + dc);
    if (j >= 0 && s.board[j] === `${by}N`) return true;
  }
  for (const [dr, dc] of KING) {
    const j = at(r + dr, c + dc);
    if (j >= 0 && s.board[j] === `${by}K`) return true;
  }
  const slide = (dirs: [number, number][], types: PieceType[]) => {
    for (const [dr, dc] of dirs) {
      let rr = r + dr;
      let cc = c + dc;
      for (let j = at(rr, cc); j >= 0; j = at((rr += dr), (cc += dc))) {
        if (s.snail === j) break;
        const p = s.board[j];
        if (p) {
          if (colorOf(p) === by && types.includes(typeOf(p))) return true;
          break;
        }
      }
    }
    return false;
  };
  return slide(ROOK_D, ['R', 'Q']) || slide(BISHOP_D, ['B', 'Q']);
}

export function kingSquare(board: (Piece | null)[], c: Color): number {
  return board.indexOf(`${c}K`);
}

export function inCheck(s: ChessState, c: Color = s.turn): boolean {
  const k = kingSquare(s.board, c);
  return k >= 0 && attacked(s, k, opp(c));
}

interface Raw {
  from: number;
  to: number;
  promotion?: PieceType;
  castle?: 'K' | 'Q';
  ep?: boolean;
}

function pseudoMoves(s: ChessState): Raw[] {
  const out: Raw[] = [];
  const me = s.turn;
  s.board.forEach((p, from) => {
    if (!p || colorOf(p) !== me) return;
    const r = rowOf(from);
    const c = colOf(from);
    const t = typeOf(p);
    const push = (to: number) => {
      const q = s.board[to];
      if (s.snail === to) return false;
      if (q && colorOf(q) === me) return false;
      out.push({ from, to });
      return !q;
    };
    if (t === 'P') {
      const dir = me === 'w' ? -1 : 1;
      const startRow = me === 'w' ? 6 : 1;
      const lastRow = me === 'w' ? 0 : 7;
      const addPawn = (to: number, extra: Partial<Raw> = {}) => {
        if (rowOf(to) === lastRow)
          for (const pr of ['Q', 'R', 'B', 'N'] as PieceType[])
            out.push({ from, to, promotion: pr, ...extra });
        else out.push({ from, to, ...extra });
      };
      const one = at(r + dir, c);
      if (one >= 0 && !blocked(s, one)) {
        addPawn(one);
        const two = at(r + 2 * dir, c);
        if (r === startRow && two >= 0 && !blocked(s, two)) out.push({ from, to: two });
      }
      for (const dc of [-1, 1]) {
        const to = at(r + dir, c + dc);
        if (to < 0) continue;
        const q = s.board[to];
        if (q && colorOf(q) !== me) addPawn(to);
        else if (to === s.ep && !q && s.snail !== to) out.push({ from, to, ep: true });
      }
    } else if (t === 'N' || t === 'K') {
      for (const [dr, dc] of t === 'N' ? KNIGHT : KING) {
        const to = at(r + dr, c + dc);
        if (to >= 0) push(to);
      }
      if (t === 'K') {
        const home = me === 'w' ? 60 : 4;
        if (from === home && !attacked(s, home, opp(me))) {
          const rook = `${me}R` as Piece;
          if (
            s.castling[`${me}K`] &&
            s.board[home + 3] === rook &&
            !blocked(s, home + 1) &&
            !blocked(s, home + 2) &&
            !attacked(s, home + 1, opp(me)) &&
            !attacked(s, home + 2, opp(me))
          )
            out.push({ from, to: home + 2, castle: 'K' });
          if (
            s.castling[`${me}Q`] &&
            s.board[home - 4] === rook &&
            !blocked(s, home - 1) &&
            !blocked(s, home - 2) &&
            !blocked(s, home - 3) &&
            !attacked(s, home - 1, opp(me)) &&
            !attacked(s, home - 2, opp(me))
          )
            out.push({ from, to: home - 2, castle: 'Q' });
        }
      }
    } else {
      const dirs = t === 'R' ? ROOK_D : t === 'B' ? BISHOP_D : [...ROOK_D, ...BISHOP_D];
      for (const [dr, dc] of dirs) {
        let rr = r + dr;
        let cc = c + dc;
        for (let to = at(rr, cc); to >= 0; to = at((rr += dr), (cc += dc))) if (!push(to)) break;
      }
    }
  });
  return out;
}

/** Aplica o lance no tabuleiro (sem caracol, sem fim de jogo). */
function applyRaw(s: ChessState, m: Raw): ChessState {
  const board = [...s.board];
  const p = board[m.from] as Piece;
  const me = colorOf(p);
  const captured = board[m.to];
  board[m.from] = null;
  board[m.to] = m.promotion ? (`${me}${m.promotion}` as Piece) : p;
  if (m.ep) board[m.to + (me === 'w' ? 8 : -8)] = null;
  if (m.castle === 'K') {
    board[m.to - 1] = board[m.to + 1] as Piece;
    board[m.to + 1] = null;
  } else if (m.castle === 'Q') {
    board[m.to + 1] = board[m.to - 2] as Piece;
    board[m.to - 2] = null;
  }
  const castling = { ...s.castling };
  if (typeOf(p) === 'K') {
    castling[`${me}K`] = false;
    castling[`${me}Q`] = false;
  }
  for (const [sqr, key] of [
    [63, 'wK'],
    [56, 'wQ'],
    [7, 'bK'],
    [0, 'bQ'],
  ] as const) {
    if (m.from === sqr || m.to === sqr) castling[key] = false;
  }
  const ep = typeOf(p) === 'P' && Math.abs(m.to - m.from) === 16 ? (m.from + m.to) / 2 : null;
  return {
    ...s,
    board,
    castling,
    ep,
    halfmove: typeOf(p) === 'P' || captured || m.ep ? 0 : s.halfmove + 1,
    fullmove: me === 'b' ? s.fullmove + 1 : s.fullmove,
    turn: opp(me),
    last: { from: m.from, to: m.to },
  };
}

export function legalRaw(s: ChessState): Raw[] {
  if (s.end) return [];
  return pseudoMoves(s).filter((m) => {
    const n = applyRaw(s, m);
    return !inCheck(n, s.turn);
  });
}

/* ------------------------------------------------------------------ caracol */

const chebyshev = (a: number, b: number) =>
  Math.max(Math.abs(rowOf(a) - rowOf(b)), Math.abs(colOf(a) - colOf(b)));

/**
 * Próxima casa do caracol rumo a `target` (casa do rei perseguido).
 * BFS em 8 direções: atravessa só casas vazias (ou o próprio alvo). Sem caminho, usa a
 * menor distância vetorial (Chebyshev, desempate euclidiano) entre as casas vizinhas livres.
 */
export function snailStep(board: (Piece | null)[], snail: number, target: number): number {
  const passable = (i: number) => i === target || board[i] === null;
  const prev = new Map<number, number>([[snail, -1]]);
  const queue = [snail];
  while (queue.length) {
    const cur = queue.shift() as number;
    if (cur === target) break;
    for (const [dr, dc] of KING) {
      const j = at(rowOf(cur) + dr, colOf(cur) + dc);
      if (j < 0 || prev.has(j) || !passable(j)) continue;
      prev.set(j, cur);
      queue.push(j);
    }
  }
  if (prev.has(target)) {
    let step = target;
    while (prev.get(step) !== snail) step = prev.get(step) as number;
    return step;
  }
  // Fallback vetorial
  const dist2 = (a: number) => (rowOf(a) - rowOf(target)) ** 2 + (colOf(a) - colOf(target)) ** 2;
  let best = snail;
  for (const [dr, dc] of KING) {
    const j = at(rowOf(snail) + dr, colOf(snail) + dc);
    if (j < 0 || !passable(j)) continue;
    const better =
      chebyshev(j, target) < chebyshev(best, target) ||
      (chebyshev(j, target) === chebyshev(best, target) && dist2(j) < dist2(best));
    if (better) best = j;
  }
  return best;
}

/* ------------------------------------------------------------------ fim de jogo */

function insufficient(board: (Piece | null)[]): boolean {
  const pieces = board.flatMap((p, i) => (p && typeOf(p) !== 'K' ? [{ p, i }] : []));
  if (pieces.length === 0) return true;
  if (pieces.length === 1) return ['B', 'N'].includes(typeOf(pieces[0]?.p as Piece));
  if (pieces.length === 2 && pieces.every((x) => typeOf(x.p) === 'B')) {
    const [a, b] = pieces as [{ p: Piece; i: number }, { p: Piece; i: number }];
    const shade = (i: number) => (rowOf(i) + colOf(i)) % 2;
    return colorOf(a.p) !== colorOf(b.p) && shade(a.i) === shade(b.i);
  }
  return false;
}

function positionKey(s: ChessState): string {
  const b = s.board.map((p) => p ?? '..').join('');
  const c = `${+s.castling.wK}${+s.castling.wQ}${+s.castling.bK}${+s.castling.bQ}`;
  return `${b}|${s.turn}|${c}|${s.ep ?? '-'}|${s.snail ?? '-'}`;
}

const seatOf = (c: Color): 0 | 1 => (c === 'w' ? 0 : 1);

/* ------------------------------------------------------------------ notação */

function san(s: ChessState, m: Raw, all: Raw[]): string {
  const p = s.board[m.from] as Piece;
  const t = typeOf(p);
  if (m.castle) return m.castle === 'K' ? 'O-O' : 'O-O-O';
  const capture = !!s.board[m.to] || m.ep;
  let out = '';
  if (t === 'P') out = capture ? (sqName(m.from)[0] ?? '') : '';
  else {
    out = t;
    const rivals = all.filter((o) => o.to === m.to && o.from !== m.from && s.board[o.from] === p);
    if (rivals.length) {
      const sameFile = rivals.some((o) => colOf(o.from) === colOf(m.from));
      const sameRank = rivals.some((o) => rowOf(o.from) === rowOf(m.from));
      if (!sameFile) out += sqName(m.from)[0];
      else if (!sameRank) out += sqName(m.from)[1];
      else out += sqName(m.from);
    }
  }
  if (capture) out += 'x';
  out += sqName(m.to);
  if (m.promotion) out += `=${m.promotion}`;
  return out;
}

/* ------------------------------------------------------------------ jogo */

export function initialBoard(): (Piece | null)[] {
  const back: PieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  const board: (Piece | null)[] = Array(64).fill(null);
  back.forEach((t, c) => {
    board[c] = `b${t}`;
    board[8 + c] = 'bP';
    board[48 + c] = 'wP';
    board[56 + c] = `w${t}`;
  });
  return board;
}

const PIECE_NAME: Record<PieceType, string> = {
  K: 'O rei',
  Q: 'A dama',
  R: 'A torre',
  B: 'O bispo',
  N: 'O cavalo',
  P: 'O peão',
};

/** Explica por que `from → to` não é um lance legal (para avisar o jogador). */
export function illegalReason(s: ChessState, from: string, to: string): string {
  const f = sq(from);
  const t = sq(to);
  const piece = s.board[f];
  if (!piece || colorOf(piece) !== s.turn) return 'Escolha uma das suas peças';
  if (s.snail === t) return 'O caracol 🐌 ocupa essa casa — ninguém pode parar nela';
  const target = s.board[t];
  if (target && colorOf(target) === s.turn) return 'Essa casa já tem uma peça sua';
  const pseudo = pseudoMoves(s).some((m) => m.from === f && m.to === t);
  if (pseudo) {
    return inCheck(s)
      ? 'Você está em xeque: esse lance não salva o rei'
      : 'Esse lance deixaria seu rei em xeque';
  }
  if (typeOf(piece) === 'K' && Math.abs(colOf(t) - colOf(f)) === 2) {
    return inCheck(s) ? 'Não pode rocar estando em xeque' : 'Roque não permitido agora';
  }
  return `${PIECE_NAME[typeOf(piece)]} não se move assim`;
}

/** Peça minha sem nenhum lance legal: por quê? */
export function stuckReason(s: ChessState): string {
  return inCheck(s)
    ? 'Você está em xeque: mova uma peça que salve o rei'
    : 'Essa peça não tem lances possíveis';
}

export function toRaw(s: ChessState, move: ChessMove): Raw | undefined {
  const from = sq(move.from);
  const to = sq(move.to);
  const promo = move.promotion ? PROMO[move.promotion] : undefined;
  return legalRaw(s).find(
    (m) => m.from === from && m.to === to && (!m.promotion || m.promotion === (promo ?? 'Q')),
  );
}

export const chess: PerfectGame<ChessState, ChessMove> = {
  init(variant) {
    const s: ChessState = {
      board: initialBoard(),
      turn: 'w',
      castling: { wK: true, wQ: true, bK: true, bQ: true },
      ep: null,
      halfmove: 0,
      fullmove: 1,
      snail: variant === 'snail' ? SNAIL_START : null,
      history: [],
      san: [],
      last: null,
      snailPath: null,
      end: undefined,
    };
    return { ...s, history: [positionKey(s)] };
  },

  apply(s, move) {
    if (s.end) throw new Error('Partida encerrada');
    const all = legalRaw(s);
    const raw = toRaw(s, move);
    if (!raw) throw new Error('Lance ilegal');
    const mover = s.turn;
    let notation = san(s, raw, all);
    let n = applyRaw(s, raw);
    n = { ...n, snailPath: null };

    // Caracol anda logo após o lance, perseguindo o rei de quem acabou de jogar
    if (n.snail !== null) {
      const target = kingSquare(n.board, mover);
      const step = snailStep(n.board, n.snail, target);
      n = { ...n, snailPath: { from: n.snail, to: step }, snail: step };
      if (step === target || n.board[step]?.[1] === 'K') {
        const victim = colorOf(n.board[step] as Piece);
        return {
          ...n,
          san: [...s.san, `${notation} 🐌`],
          end: { winner: seatOf(opp(victim)), reason: 'snail' },
        };
      }
    }

    const replies = legalRaw(n);
    const check = inCheck(n);
    if (!replies.length && check) notation += '#';
    else if (check) notation += '+';
    const key = positionKey(n);
    const history = [...n.history, key];
    n = { ...n, san: [...s.san, notation], history };

    if (!replies.length) {
      return {
        ...n,
        end: check
          ? { winner: seatOf(mover), reason: 'checkmate' }
          : { winner: null, reason: 'stalemate' },
      };
    }
    if (n.halfmove >= 100) return { ...n, end: { winner: null, reason: 'fifty' } };
    if (history.filter((k) => k === key).length >= 3)
      return { ...n, end: { winner: null, reason: 'repetition' } };
    if (insufficient(n.board)) return { ...n, end: { winner: null, reason: 'material' } };
    return n;
  },

  toMove: (s) => seatOf(s.turn),
  result: (s) => (s.end ? { winner: s.end.winner } : undefined),
  legalMoves(s) {
    return legalRaw(s).map((m) => ({
      from: sqName(m.from),
      to: sqName(m.to),
      ...(m.promotion ? { promotion: m.promotion.toLowerCase() as Promotion } : {}),
    }));
  },
};

export const END_TEXT: Record<ChessEnd, string> = {
  checkmate: 'Xeque-mate',
  stalemate: 'Afogamento (empate)',
  snail: 'O caracol pegou o rei! 🐌',
  fifty: 'Regra dos 50 lances (empate)',
  repetition: 'Repetição tripla (empate)',
  material: 'Material insuficiente (empate)',
};

export const GLYPH: Record<Piece, string> = {
  wK: '♔',
  wQ: '♕',
  wR: '♖',
  wB: '♗',
  wN: '♘',
  wP: '♙',
  bK: '♚',
  bQ: '♛',
  bR: '♜',
  bB: '♝',
  bN: '♞',
  bP: '♟',
};
