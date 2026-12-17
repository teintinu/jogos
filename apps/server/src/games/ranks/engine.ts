import {
  type RankCode,
  RANKS_ARMY,
  RANKS_LAKES,
  RANKS_SIZE,
  type RanksAction,
  type RanksView,
} from '@jogos/shared';
import {
  asEnum,
  asInt,
  asObject,
  GameRuleError,
  type HiddenGameEngine,
  pushLog,
  type Rng,
  rule,
  shuffle,
} from '../types.ts';

/**
 * Patentes (inspirado em jogos de exército oculto), tabuleiro 8×8 com 4 casas de lago.
 * Cada lado: 20 peças nas suas 3 fileiras. Patentes do inimigo só aparecem quando há combate.
 * Combate: maior patente vence; iguais se eliminam; espião (1) vence o marechal (10) se ATACAR;
 * bomba elimina qualquer atacante exceto o sapador (3); capturar a bandeira vence.
 * Batedor (2) anda várias casas em linha reta. Bombas e bandeira não se movem.
 */
const N = RANKS_SIZE;
const LAKES = new Set(RANKS_LAKES);
export const MOVE_LIMIT = 600;

export interface RanksPiece {
  id: number;
  owner: 0 | 1;
  rank: RankCode;
  revealed: boolean;
}

export interface RanksState {
  players: [string, string];
  phase: 'setup' | 'play' | 'over';
  board: (RanksPiece | null)[];
  ready: [boolean, boolean];
  turn: 0 | 1;
  moves: number;
  lastBattle: RanksView['lastBattle'];
  lastMove: { from: number; to: number } | null;
  captured: [RankCode[], RankCode[]]; // peças perdidas por cada assento
  winner: 0 | 1 | null | undefined;
  log: string[];
}

export const ARMY: RankCode[] = (Object.entries(RANKS_ARMY) as [RankCode, number][]).flatMap(([r, n]) =>
  Array(n).fill(r),
);

/** Casas de setup do assento, na ordem do layout (da fileira mais próxima do centro para o fundo). */
export function setupSquares(seat: 0 | 1): number[] {
  const rows = seat === 0 ? [5, 6, 7] : [2, 1, 0];
  return rows.flatMap((r) => Array.from({ length: N }, (_, c) => r * N + c));
}

const isMovable = (r: RankCode) => r !== 'B' && r !== 'F';
const power = (r: RankCode) => (r === 'F' ? 0 : r === 'B' ? 11 : Number(r));

/** Resultado do ataque a → d. */
export function battle(a: RankCode, d: RankCode): 'attacker' | 'defender' | 'both' {
  if (d === 'F') return 'attacker';
  if (d === 'B') return a === '3' ? 'attacker' : 'defender';
  if (a === '1' && d === '10') return 'attacker';
  if (power(a) === power(d)) return 'both';
  return power(a) > power(d) ? 'attacker' : 'defender';
}

function placeArmy(s: RanksState, seat: 0 | 1, layout: (RankCode | null)[]): RanksState {
  const counts: Record<string, number> = {};
  for (const r of layout) if (r) counts[r] = (counts[r] ?? 0) + 1;
  for (const [r, n] of Object.entries(RANKS_ARMY)) {
    rule((counts[r] ?? 0) === n, `O exército deve ter ${n}× ${r}`);
  }
  const squares = setupSquares(seat);
  const board = [...s.board];
  let id = seat * 100;
  layout.forEach((r, i) => {
    if (r) board[squares[i] as number] = { id: id++, owner: seat, rank: r, revealed: false };
  });
  const ready: [boolean, boolean] = [...s.ready];
  ready[seat] = true;
  return { ...s, board, ready, phase: ready[0] && ready[1] ? 'play' : 'setup' };
}

export function randomLayout(rng: Rng): (RankCode | null)[] {
  // bandeira no fundo, com bombas ao redor quando possível
  const layout: (RankCode | null)[] = Array(24).fill(null);
  const back = 16 + Math.floor(rng() * 8);
  layout[back] = 'F';
  const around = [back - 1, back + 1, back - 8].filter((i) => i >= 0 && i < 24 && Math.floor(i / 8) >= Math.floor(back / 8) - 1);
  let bombs = 0;
  for (const i of shuffle(around, rng)) {
    if (bombs < 2 && layout[i] === null && Math.abs((i % 8) - (back % 8)) <= 1) {
      layout[i] = 'B';
      bombs++;
    }
  }
  const rest = [...ARMY];
  rest.splice(rest.indexOf('F'), 1);
  for (let k = 0; k < bombs; k++) rest.splice(rest.indexOf('B'), 1);
  const free = shuffle(layout.flatMap((x, i) => (x === null ? [i] : [])), rng).slice(0, rest.length);
  shuffle(rest, rng).forEach((r, k) => {
    layout[free[k] as number] = r;
  });
  return layout;
}

function stepsFrom(s: RanksState, from: number): number[] {
  const p = s.board[from];
  if (!p || !isMovable(p.rank)) return [];
  const r0 = Math.floor(from / N);
  const c0 = from % N;
  const out: number[] = [];
  for (const [dr, dc] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ] as [number, number][]) {
    let r = r0 + dr;
    let c = c0 + dc;
    while (r >= 0 && r < N && c >= 0 && c < N) {
      const i = r * N + c;
      if (LAKES.has(i)) break;
      const q = s.board[i];
      if (q) {
        if (q.owner !== p.owner) out.push(i);
        break;
      }
      out.push(i);
      if (p.rank !== '2') break;
      r += dr;
      c += dc;
    }
  }
  return out;
}

function allMoves(s: RanksState, seat: 0 | 1): { from: number; to: number }[] {
  return s.board.flatMap((p, from) => (p && p.owner === seat ? stepsFrom(s, from).map((to) => ({ from, to })) : []));
}

export const ranksEngine: HiddenGameEngine<RanksState, RanksAction, RanksView> = {
  init(playerIds) {
    const [a, b] = playerIds as [string, string];
    return {
      players: [a, b],
      phase: 'setup',
      board: Array(N * N).fill(null),
      ready: [false, false],
      turn: 0,
      moves: 0,
      lastBattle: null,
      lastMove: null,
      captured: [[], []],
      winner: undefined,
      log: [],
    };
  },

  parseAction(raw) {
    const o = asObject(raw);
    const type = asEnum(o.type, ['setup', 'random', 'move'] as const, 'type');
    if (type === 'random') return { type };
    if (type === 'move') return { type, from: asInt(o.from, 'from', 0, 63), to: asInt(o.to, 'to', 0, 63) };
    if (!Array.isArray(o.layout) || o.layout.length !== 24) throw new GameRuleError('layout inválido');
    const codes = Object.keys(RANKS_ARMY) as RankCode[];
    return { type, layout: o.layout.map((x) => (x === null ? null : asEnum(x, codes, 'peça'))) };
  },

  act(s, p, a, rng) {
    const seat = s.players.indexOf(p) as 0 | 1;
    rule(seat === 0 || seat === 1, 'Jogador fora da partida');
    rule(s.phase !== 'over', 'Partida encerrada');
    if (a.type === 'random' || a.type === 'setup') {
      rule(s.phase === 'setup' && !s.ready[seat], 'Exército já posicionado');
      return placeArmy(s, seat, a.type === 'random' ? randomLayout(rng) : a.layout);
    }
    rule(s.phase === 'play', 'Aguardando os dois exércitos');
    rule(s.turn === seat, 'Não é sua vez');
    const piece = s.board[a.from];
    rule(piece && piece.owner === seat, 'Escolha uma peça sua');
    rule(stepsFrom(s, a.from).includes(a.to), 'Movimento inválido');

    const board = [...s.board];
    const target = board[a.to];
    const captured: [RankCode[], RankCode[]] = [[...s.captured[0]], [...s.captured[1]]];
    let lastBattle: RanksView['lastBattle'] = null;
    let winner: RanksState['winner'];
    let log = s.log;
    board[a.from] = null;
    if (!target) board[a.to] = piece;
    else {
      const res = battle(piece.rank, target.rank);
      lastBattle = { at: a.to, attacker: piece.rank, defender: target.rank, result: res };
      log = pushLog(log, `Combate: ${piece.rank} × ${target.rank} → ${res === 'both' ? 'ambos caem' : res === 'attacker' ? 'atacante vence' : 'defensor vence'}`);
      if (res === 'attacker') {
        board[a.to] = { ...piece, revealed: true };
        captured[target.owner].push(target.rank);
        if (target.rank === 'F') winner = seat;
      } else if (res === 'defender') {
        board[a.to] = { ...target, revealed: true };
        captured[seat].push(piece.rank);
      } else {
        board[a.to] = null;
        captured[seat].push(piece.rank);
        captured[target.owner].push(target.rank);
      }
    }
    let next: RanksState = {
      ...s,
      board,
      captured,
      lastBattle,
      lastMove: { from: a.from, to: a.to },
      turn: (1 - seat) as 0 | 1,
      moves: s.moves + 1,
      log,
    };
    if (winner === undefined) {
      const oppMoves = allMoves(next, next.turn).length;
      if (!oppMoves) winner = allMoves(next, seat).length ? seat : null;
      else if (next.moves >= MOVE_LIMIT) winner = null;
    }
    if (winner !== undefined) next = { ...next, phase: 'over', winner };
    return next;
  },

  view(s, p) {
    const seat = (s.players.indexOf(p) === 1 ? 1 : 0) as 0 | 1;
    const over = s.phase === 'over';
    return {
      me: p,
      seat,
      phase: s.phase,
      ready: { [s.players[0]]: s.ready[0], [s.players[1]]: s.ready[1] },
      board: s.board.map((q) =>
        q
          ? {
              owner: q.owner === seat ? 'me' : 'enemy',
              rank: q.owner === seat || q.revealed || over ? q.rank : null,
              revealed: q.revealed,
            }
          : null,
      ),
      turn: s.phase === 'play' ? s.players[s.turn] : null,
      lastBattle: s.lastBattle,
      lastMove: s.lastMove,
      captured: { mine: s.captured[seat], theirs: s.captured[(1 - seat) as 0 | 1] },
      winnerId: s.winner === undefined || s.winner === null ? null : s.players[s.winner],
      log: s.log.slice(-10),
    };
  },

  activePlayers(s) {
    if (s.phase === 'setup') return s.players.filter((_, i) => !s.ready[i]);
    if (s.phase === 'play') return [s.players[s.turn]];
    return [];
  },
  result: (s) =>
    s.phase !== 'over' ? undefined : { winners: s.winner === null || s.winner === undefined ? [] : [s.players[s.winner]] },
  legalActions(s, p) {
    const seat = s.players.indexOf(p) as 0 | 1;
    if (s.phase === 'setup') return s.ready[seat] ? [] : [{ type: 'random' }];
    if (s.phase !== 'play' || s.turn !== seat) return [];
    return allMoves(s, seat).map((m) => ({ type: 'move' as const, ...m }));
  },
  onTimeout(s, playerIds, rng) {
    let next = s;
    for (const p of playerIds) {
      const acts = ranksEngine.legalActions(next, p, rng);
      const a = acts[Math.floor(rng() * acts.length)];
      if (a) next = ranksEngine.act(next, p, a, rng);
    }
    return next;
  },
};
