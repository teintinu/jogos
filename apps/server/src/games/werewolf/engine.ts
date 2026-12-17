import type { WerewolfAction, WerewolfRole, WerewolfView } from '@jogos/shared';
import {
  asEnum,
  asObject,
  asString,
  type HiddenGameEngine,
  pick,
  pushLog,
  type Rng,
  rule,
  shuffle,
} from '../types.ts';

/**
 * Lobisomem. Noite: lobisomens escolhem a vítima (maioria da matilha), vidente investiga,
 * médico protege. Dia: todos os vivos votam em segredo para linchar (maioria simples; empate
 * = ninguém). Papéis são revelados ao morrer. Aldeia vence sem lobisomens; lobisomens vencem
 * ao igualar os demais. Eliminados não falam no chat.
 */
export interface WerewolfState {
  players: string[];
  roles: Record<string, WerewolfRole>;
  alive: string[];
  phase: 'night' | 'day' | 'over';
  day: number;
  nightActions: Record<string, string>;
  dayVotes: Record<string, string | null>;
  seerResults: { target: string; wolf: boolean }[];
  lastNight: WerewolfView['lastNight'];
  lastDay: WerewolfView['lastDay'];
  winner: 'aldeia' | 'lobisomens' | null;
  log: string[];
}

export function wolvesFor(n: number): number {
  if (n <= 6) return 1;
  if (n <= 10) return 2;
  return 3;
}

const isWolf = (s: WerewolfState, p: string) => s.roles[p] === 'lobisomem';
const aliveWith = (s: WerewolfState, role: WerewolfRole) => s.alive.filter((p) => s.roles[p] === role);

/** Quem ainda precisa agir à noite. */
function nightActors(s: WerewolfState): string[] {
  return s.alive.filter((p) => ['lobisomem', 'vidente', 'medico'].includes(s.roles[p] as string));
}

function checkWinner(s: WerewolfState): WerewolfState {
  const wolves = s.alive.filter((p) => isWolf(s, p)).length;
  const others = s.alive.length - wolves;
  if (wolves === 0) return { ...s, phase: 'over', winner: 'aldeia', log: pushLog(s.log, 'A aldeia venceu!') };
  if (wolves >= others) return { ...s, phase: 'over', winner: 'lobisomens', log: pushLog(s.log, 'Os lobisomens venceram!') };
  return s;
}

/** Alvo com mais votos; empate → sorteio entre os empatados (noite) ou ninguém (dia). */
function plurality(votes: (string | null)[], tieBreak: Rng | null): string | null {
  const count = new Map<string, number>();
  for (const v of votes) if (v) count.set(v, (count.get(v) ?? 0) + 1);
  const max = Math.max(0, ...count.values());
  const top = [...count.entries()].filter(([, c]) => c === max).map(([k]) => k);
  if (!top.length) return null;
  if (top.length === 1) return top[0] as string;
  return tieBreak ? pick(top, tieBreak) : null;
}

function resolveNight(s: WerewolfState, rng: Rng): WerewolfState {
  const wolves = aliveWith(s, 'lobisomem');
  const victim = plurality(
    wolves.map((w) => s.nightActions[w] ?? null),
    rng,
  );
  const doctor = aliveWith(s, 'medico')[0];
  const saved = !!victim && !!doctor && s.nightActions[doctor] === victim;
  const seer = aliveWith(s, 'vidente')[0];
  const seerResults = [...s.seerResults];
  if (seer && s.nightActions[seer]) {
    const t = s.nightActions[seer] as string;
    seerResults.push({ target: t, wolf: isWolf(s, t) });
  }
  const killed = victim && !saved ? victim : null;
  const next: WerewolfState = {
    ...s,
    alive: killed ? s.alive.filter((p) => p !== killed) : s.alive,
    phase: 'day',
    nightActions: {},
    dayVotes: {},
    seerResults,
    lastNight: { killed, saved },
    log: pushLog(
      s.log,
      killed
        ? `Amanheceu: ${killed} foi atacado(a) durante a noite. Era ${s.roles[killed]}.`
        : saved
          ? 'Amanheceu: o médico salvou alguém!'
          : 'Amanheceu: ninguém morreu.',
    ),
  };
  return checkWinner(next);
}

function resolveDay(s: WerewolfState): WerewolfState {
  const lynched = plurality(
    s.alive.map((p) => s.dayVotes[p] ?? null),
    null,
  );
  const next: WerewolfState = {
    ...s,
    alive: lynched ? s.alive.filter((p) => p !== lynched) : s.alive,
    phase: 'night',
    day: s.day + 1,
    dayVotes: {},
    lastDay: { lynched, votes: { ...s.dayVotes } },
    log: pushLog(
      s.log,
      lynched ? `A aldeia linchou ${lynched}. Era ${s.roles[lynched]}.` : 'A aldeia não chegou a um consenso.',
      'Anoiteceu…',
    ),
  };
  return checkWinner(next);
}

export const werewolfEngine: HiddenGameEngine<WerewolfState, WerewolfAction, WerewolfView> = {
  init(playerIds, variant, rng) {
    const n = playerIds.length;
    const w = wolvesFor(n);
    const roles: WerewolfRole[] = Array(w).fill('lobisomem');
    if (variant !== 'simples') roles.push('vidente', 'medico');
    while (roles.length < n) roles.push('aldeao');
    const shuffled = shuffle(roles, rng);
    return {
      players: [...playerIds],
      roles: Object.fromEntries(playerIds.map((p, i) => [p, shuffled[i] as WerewolfRole])),
      alive: [...playerIds],
      phase: 'night',
      day: 1,
      nightActions: {},
      dayVotes: {},
      seerResults: [],
      lastNight: null,
      lastDay: null,
      winner: null,
      log: ['Anoiteceu na aldeia…'],
    };
  },

  parseAction(raw) {
    const o = asObject(raw);
    const type = asEnum(o.type, ['night', 'vote'] as const, 'type');
    if (type === 'night') return { type, target: asString(o.target, 'target', 64) };
    return { type, target: o.target === null ? null : asString(o.target, 'target', 64) };
  },

  act(s, p, a, rng) {
    rule(s.phase !== 'over', 'Partida encerrada');
    rule(s.alive.includes(p), 'Você foi eliminado(a)');
    if (a.type === 'night') {
      rule(s.phase === 'night', 'Só à noite');
      rule(nightActors(s).includes(p), 'Você dorme à noite');
      rule(!(p in s.nightActions), 'Você já agiu esta noite');
      rule(s.alive.includes(a.target), 'Alvo inválido');
      if (isWolf(s, p)) rule(!isWolf(s, a.target), 'Escolha alguém que não seja da matilha');
      if (s.roles[p] === 'vidente') rule(a.target !== p, 'Investigue outra pessoa');
      const next = { ...s, nightActions: { ...s.nightActions, [p]: a.target } };
      return nightActors(next).every((x) => x in next.nightActions) ? resolveNight(next, rng) : next;
    }
    rule(s.phase === 'day', 'Votação só de dia');
    rule(!(p in s.dayVotes), 'Você já votou');
    if (a.target !== null) {
      rule(s.alive.includes(a.target), 'Voto inválido');
      rule(a.target !== p, 'Não vote em si mesmo');
    }
    const next = { ...s, dayVotes: { ...s.dayVotes, [p]: a.target } };
    return next.alive.every((x) => x in next.dayVotes) ? resolveDay(next) : next;
  },

  view(s, p) {
    const role = s.roles[p] as WerewolfRole;
    const wolf = role === 'lobisomem';
    const over = s.phase === 'over';
    const dead = s.players.filter((x) => !s.alive.includes(x));
    return {
      me: p,
      myRole: role,
      alive: s.alive,
      revealed: Object.fromEntries((over ? s.players : dead).map((x) => [x, s.roles[x] as WerewolfRole])),
      pack: wolf ? s.players.filter((x) => isWolf(s, x)) : [],
      packVotes: wolf
        ? Object.fromEntries(Object.entries(s.nightActions).filter(([k]) => isWolf(s, k)))
        : {},
      phase: s.phase,
      day: s.day,
      acted: s.phase === 'night' ? p in s.nightActions : s.phase === 'day' ? p in s.dayVotes : true,
      voted: Object.fromEntries(s.alive.map((x) => [x, x in s.dayVotes])),
      seerResults: role === 'vidente' ? s.seerResults : [],
      lastNight: s.lastNight,
      lastDay: s.lastDay,
      winner: s.winner,
      log: s.log.slice(-12),
    };
  },

  activePlayers(s) {
    if (s.phase === 'night') return nightActors(s).filter((p) => !(p in s.nightActions));
    if (s.phase === 'day') return s.alive.filter((p) => !(p in s.dayVotes));
    return [];
  },

  result(s) {
    if (s.phase !== 'over' || !s.winner) return undefined;
    const wolvesWon = s.winner === 'lobisomens';
    return { winners: s.players.filter((p) => isWolf(s, p) === wolvesWon) };
  },

  legalActions(s, p, rng) {
    if (!werewolfEngine.activePlayers(s).includes(p)) return [];
    if (s.phase === 'night') {
      const targets = s.alive.filter((t) => (isWolf(s, p) ? !isWolf(s, t) : s.roles[p] === 'vidente' ? t !== p : true));
      return targets.length ? [{ type: 'night', target: pick(targets, rng) }] : [];
    }
    const others = s.alive.filter((t) => t !== p);
    return [{ type: 'vote', target: rng() < 0.2 ? null : pick(others, rng) }];
  },

  onTimeout(s, playerIds, rng) {
    let next = s;
    for (const p of playerIds) {
      if (next.phase === 'over') break;
      if (next.phase === 'night' && isWolf(next, p)) {
        const [a] = werewolfEngine.legalActions(next, p, rng);
        if (a) next = werewolfEngine.act(next, p, a, rng);
      } else if (next.phase === 'night') {
        // vidente/médico que não agiram: perdem a ação
        next = { ...next, nightActions: { ...next.nightActions, [p]: p } };
        if (nightActors(next).every((x) => x in next.nightActions)) next = resolveNight(next, rng);
      } else if (next.phase === 'day') {
        next = werewolfEngine.act(next, p, { type: 'vote', target: null }, rng);
      }
    }
    return next;
  },

  canChat: (s, p) => s.phase === 'over' || s.alive.includes(p),
};

