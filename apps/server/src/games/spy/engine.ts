import { SPY_LOCATIONS, type SpyAction, type SpyView } from '@jogos/shared';
import { asEnum, asObject, asString, type HiddenGameEngine, pick, pushLog, type Rng, rule } from '../types.ts';

/**
 * Espião: todos recebem o mesmo local, menos o espião. Conversem pelo chat fazendo perguntas.
 * Todos votam em quem acham que é o espião (voto secreto até o fim da votação).
 * - O espião pode tentar adivinhar o local a qualquer momento: acertou → vence a rodada.
 * - Votação: se o mais votado (sem empate) for o espião, os locais vencem; senão, o espião vence.
 * Pontos: espião vencedor +2; cada local +1 quando os locais vencem.
 */
export interface SpyState {
  players: string[];
  rounds: number;
  round: number;
  spy: string;
  location: string;
  votes: Record<string, string | null>;
  scores: Record<string, number>;
  history: SpyView['history'];
  usedLocations: string[];
  over: boolean;
  log: string[];
}

function startRound(s: SpyState, rng: Rng): SpyState {
  const available = SPY_LOCATIONS.filter((l) => !s.usedLocations.includes(l));
  const location = pick(available.length ? available : SPY_LOCATIONS, rng);
  return {
    ...s,
    spy: pick(s.players, rng),
    location,
    votes: {},
    usedLocations: [...s.usedLocations, location],
  };
}

function endRound(s: SpyState, spyWins: boolean, how: string, rng: Rng): SpyState {
  const scores = { ...s.scores };
  if (spyWins) scores[s.spy] = (scores[s.spy] ?? 0) + 2;
  else for (const p of s.players) if (p !== s.spy) scores[p] = (scores[p] ?? 0) + 1;
  const history = [...s.history, { location: s.location, spy: s.spy, winner: spyWins ? 'espiao' : 'locais', how } as const];
  const round = s.round + 1;
  const next: SpyState = {
    ...s,
    scores,
    history,
    round,
    log: pushLog(s.log, `Rodada ${s.round}: o espião era ${s.spy} — ${how}`),
  };
  if (round > s.rounds) return { ...next, over: true, round: s.round };
  return startRound(next, rng);
}

export const spyEngine: HiddenGameEngine<SpyState, SpyAction, SpyView> = {
  init(playerIds, variant, rng) {
    const base: SpyState = {
      players: [...playerIds],
      rounds: variant === '1' ? 1 : 3,
      round: 1,
      spy: '',
      location: '',
      votes: {},
      scores: Object.fromEntries(playerIds.map((p) => [p, 0])),
      history: [],
      usedLocations: [],
      over: false,
      log: [],
    };
    return startRound(base, rng);
  },

  parseAction(raw) {
    const o = asObject(raw);
    const type = asEnum(o.type, ['vote', 'guess'] as const, 'type');
    if (type === 'guess') return { type, location: asString(o.location, 'location', 60) };
    return { type, target: o.target === null ? null : asString(o.target, 'target', 64) };
  },

  act(s, p, a, rng) {
    rule(!s.over, 'Partida encerrada');
    rule(s.players.includes(p), 'Jogador fora da partida');
    if (a.type === 'guess') {
      rule(p === s.spy, 'Só o espião pode adivinhar o local');
      const right = a.location === s.location;
      return endRound(s, right, right ? `adivinhou o local (${s.location})` : `errou o local (era ${s.location})`, rng);
    }
    rule(!(p in s.votes), 'Você já votou');
    if (a.target !== null) {
      rule(s.players.includes(a.target) && a.target !== p, 'Voto inválido');
    }
    const votes = { ...s.votes, [p]: a.target };
    const next = { ...s, votes };
    if (!s.players.every((pl) => pl in votes)) return next;
    const count = new Map<string, number>();
    for (const v of Object.values(votes)) if (v) count.set(v, (count.get(v) ?? 0) + 1);
    const max = Math.max(0, ...count.values());
    const top = [...count.entries()].filter(([, c]) => c === max).map(([k]) => k);
    const accused = top.length === 1 ? top[0] : null;
    if (accused === s.spy) return endRound(next, false, 'foi desmascarado na votação', rng);
    return endRound(next, true, accused ? `a votação acusou ${accused}, que era inocente` : 'a votação empatou', rng);
  },

  view(s, p) {
    const isSpy = p === s.spy && !s.over;
    return {
      me: p,
      round: s.round,
      totalRounds: s.rounds,
      isSpy,
      location: isSpy ? null : s.over ? null : s.location,
      locations: SPY_LOCATIONS,
      voted: Object.fromEntries(s.players.map((pl) => [pl, pl in s.votes])),
      myVote: s.votes[p],
      scores: s.scores,
      history: s.history,
      over: s.over,
    };
  },

  activePlayers: (s) => (s.over ? [] : s.players.filter((p) => !(p in s.votes))),
  result(s) {
    if (!s.over) return undefined;
    const top = Math.max(...s.players.map((p) => s.scores[p] ?? 0));
    const winners = s.players.filter((p) => (s.scores[p] ?? 0) === top);
    return { winners: winners.length === s.players.length ? [] : winners };
  },
  legalActions(s, p, rng) {
    if (s.over || p in s.votes) return [];
    const out: SpyAction[] = [{ type: 'vote', target: pick(s.players.filter((x) => x !== p), rng) }];
    if (p === s.spy && rng() < 0.3) out.push({ type: 'guess', location: pick(SPY_LOCATIONS, rng) });
    return out;
  },
  onTimeout(s, playerIds, rng) {
    let next = s;
    for (const p of playerIds) {
      if (next.over || p in next.votes) continue;
      next = spyEngine.act(next, p, { type: 'vote', target: null }, rng);
    }
    return next;
  },
};
