import type { BackgammonAction, BackgammonView } from '@jogos/shared';
import { asInt, asObject, GameRuleError, type HiddenGameEngine, pushLog, type Rng, rollDie, rule } from '../types.ts';

/**
 * Gamão (sem cubo de dobra). Dados sorteados pelo servidor no início de cada vez.
 * Regras: entrar do bar primeiro; não pode parar em ponto com 2+ peças inimigas; pode bater blot;
 * retirar só com todas na casa; deve usar o máximo de dados possível e, se só um, o maior.
 */
export interface BgState {
  players: [string, string];
  points: number[]; // 0..25; usamos 1..24
  bar: [number, number];
  off: [number, number];
  turn: 0 | 1;
  dice: number[];
  remaining: number[];
  winner: 0 | 1 | null;
  log: string[];
}

type Step = { from: number | 'bar'; die: number; to: number | 'off' };

const sign = (seat: 0 | 1) => (seat === 0 ? 1 : -1);
const mine = (s: BgState, seat: 0 | 1, i: number) => (s.points[i] ?? 0) * sign(seat) > 0;
const enemyCount = (s: BgState, seat: 0 | 1, i: number) => Math.max(0, -(s.points[i] ?? 0) * sign(seat));

/** distância até sair (1..24) para o assento */
const pip = (seat: 0 | 1, point: number) => (seat === 0 ? point : 25 - point);
const fromPip = (seat: 0 | 1, d: number) => (seat === 0 ? d : 25 - d);

function allHome(s: BgState, seat: 0 | 1): boolean {
  if (s.bar[seat]) return false;
  for (let i = 1; i <= 24; i++) if (mine(s, seat, i) && pip(seat, i) > 6) return false;
  return true;
}

function singleSteps(s: BgState, seat: 0 | 1, die: number): Step[] {
  const out: Step[] = [];
  const canLand = (i: number) => enemyCount(s, seat, i) < 2;
  if (s.bar[seat]) {
    const to = fromPip(seat, 25 - die);
    if (canLand(to)) out.push({ from: 'bar', die, to });
    return out;
  }
  const home = allHome(s, seat);
  for (let i = 1; i <= 24; i++) {
    if (!mine(s, seat, i)) continue;
    const d = pip(seat, i) - die;
    if (d >= 1) {
      const to = fromPip(seat, d);
      if (canLand(to)) out.push({ from: i, die, to });
    } else if (home) {
      if (d === 0) out.push({ from: i, die, to: 'off' });
      else {
        // pode retirar com dado maior só se não houver peça mais longe
        let farther = false;
        for (let j = 1; j <= 24; j++) if (mine(s, seat, j) && pip(seat, j) > pip(seat, i)) farther = true;
        if (!farther) out.push({ from: i, die, to: 'off' });
      }
    }
  }
  return out;
}

function applyStep(s: BgState, seat: 0 | 1, st: Step): BgState {
  const points = [...s.points];
  const bar: [number, number] = [...s.bar];
  const off: [number, number] = [...s.off];
  if (st.from === 'bar') bar[seat] -= 1;
  else points[st.from] = (points[st.from] ?? 0) - sign(seat);
  if (st.to === 'off') off[seat] += 1;
  else {
    if (enemyCount(s, seat, st.to) === 1) {
      points[st.to] = 0;
      bar[(1 - seat) as 0 | 1] += 1;
    }
    points[st.to] = (points[st.to] ?? 0) + sign(seat);
  }
  const remaining = [...s.remaining];
  remaining.splice(remaining.indexOf(st.die), 1);
  return { ...s, points, bar, off, remaining };
}

/** Maior número de dados utilizáveis a partir daqui (com memo). */
function maxUse(s: BgState, seat: 0 | 1, memo = new Map<string, number>()): number {
  if (!s.remaining.length || s.off[seat] === 15) return 0;
  const key = `${s.points.join(',')}|${s.bar.join(',')}|${s.off.join(',')}|${s.remaining.join(',')}`;
  const hit = memo.get(key);
  if (hit !== undefined) return hit;
  let best = 0;
  outer: for (const die of new Set(s.remaining)) {
    for (const st of singleSteps(s, seat, die)) {
      best = Math.max(best, 1 + maxUse(applyStep(s, seat, st), seat, memo));
      if (best === s.remaining.length) break outer;
    }
  }
  memo.set(key, best);
  return best;
}

/** Passos legais respeitando "usar o máximo de dados" e "o maior, se só um". */
export function legalSteps(s: BgState): Step[] {
  if (s.winner !== null) return [];
  const seat = s.turn;
  const memo = new Map<string, number>();
  const target = maxUse(s, seat, memo);
  if (target === 0) return [];
  const out: Step[] = [];
  for (const die of new Set(s.remaining)) {
    for (const st of singleSteps(s, seat, die)) {
      if (1 + maxUse(applyStep(s, seat, st), seat, memo) === target) out.push(st);
    }
  }
  // usando só um dado (de dois diferentes): obrigatório o maior, se possível
  if (target === 1 && s.remaining.length === 2 && s.remaining[0] !== s.remaining[1]) {
    const hi = Math.max(...s.remaining);
    const withHi = out.filter((st) => st.die === hi);
    if (withHi.length) return withHi;
  }
  return out;
}

function roll(s: BgState, rng: Rng): BgState {
  const a = rollDie(rng);
  const b = rollDie(rng);
  const dice = a === b ? [a, a, a, a] : [a, b];
  return { ...s, dice: [a, b], remaining: dice, log: pushLog(s.log, `${s.players[s.turn]} tirou ${a} e ${b}`) };
}

/** Passa a vez enquanto o jogador não tiver lance possível. */
function settleTurn(s: BgState, rng: Rng): BgState {
  let next = s;
  for (let guard = 0; guard < 20; guard++) {
    if (next.winner !== null) return next;
    if (next.remaining.length && legalSteps(next).length) return next;
    if (next.remaining.length) next = { ...next, log: pushLog(next.log, `${next.players[next.turn]} não tem lance`) };
    next = roll({ ...next, turn: (1 - next.turn) as 0 | 1 }, rng);
  }
  return next;
}

export function initialPoints(): number[] {
  const p = Array(26).fill(0);
  p[24] = 2;
  p[13] = 5;
  p[8] = 3;
  p[6] = 5;
  p[1] = -2;
  p[12] = -5;
  p[17] = -3;
  p[19] = -5;
  return p;
}

export const backgammonEngine: HiddenGameEngine<BgState, BackgammonAction, BackgammonView> = {
  init(playerIds, _variant, rng) {
    const [a, b] = playerIds as [string, string];
    const s: BgState = {
      players: [a, b],
      points: initialPoints(),
      bar: [0, 0],
      off: [0, 0],
      turn: 0,
      dice: [],
      remaining: [],
      winner: null,
      log: [],
    };
    return settleTurn(roll(s, rng), rng);
  },

  parseAction(raw) {
    const o = asObject(raw);
    const from = o.from === 'bar' ? 'bar' : asInt(o.from, 'from', 1, 24);
    return { type: 'move', from, die: asInt(o.die, 'die', 1, 6) };
  },

  act(s, p, a, rng) {
    rule(s.winner === null, 'Partida encerrada');
    rule(s.players[s.turn] === p, 'Não é sua vez');
    const st = legalSteps(s).find((x) => x.from === a.from && x.die === a.die);
    if (!st) throw new GameRuleError('Lance inválido');
    let next = applyStep(s, s.turn, st);
    next = { ...next, log: pushLog(next.log, `${p}: ${st.from} → ${st.to}`) };
    if (next.off[s.turn] === 15) return { ...next, winner: s.turn, remaining: [], log: pushLog(next.log, `${p} venceu!`) };
    if (!next.remaining.length || !legalSteps(next).length) {
      next = roll({ ...next, turn: (1 - s.turn) as 0 | 1 }, rng);
      next = settleTurn(next, rng);
    }
    return next;
  },

  view(s, p) {
    const seat = (s.players.indexOf(p) === 1 ? 1 : 0) as 0 | 1;
    return {
      me: p,
      seat,
      points: s.points,
      bar: s.bar,
      off: s.off,
      turn: s.winner === null ? s.players[s.turn] : null,
      dice: s.dice,
      remaining: s.remaining,
      legal: s.players[s.turn] === p ? legalSteps(s) : [],
      winnerId: s.winner === null ? null : s.players[s.winner],
      log: s.log.slice(-10),
    };
  },

  activePlayers: (s) => (s.winner === null ? [s.players[s.turn]] : []),
  result: (s) => (s.winner === null ? undefined : { winners: [s.players[s.winner]] }),
  legalActions: (s, p) =>
    s.players[s.turn] === p ? legalSteps(s).map((st) => ({ type: 'move' as const, from: st.from, die: st.die })) : [],
  onTimeout(s, [p], rng) {
    let next = s;
    for (let guard = 0; guard < 4 && p && next.players[next.turn] === p && next.winner === null; guard++) {
      const [a] = backgammonEngine.legalActions(next, p, rng);
      if (!a) break;
      next = backgammonEngine.act(next, p, a, rng);
    }
    return next;
  },
};
