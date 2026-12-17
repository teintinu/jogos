import { RPS_CHOICES, type RpsAction, type RpsChoice, type RpsRound, type RpsView } from '@jogos/shared';
import { asEnum, asObject, type HiddenGameEngine, pick, rule } from '../types.ts';

/** Quem cada opção vence. */
const BEATS: Record<RpsChoice, RpsChoice[]> = {
  pedra: ['tesoura', 'lagarto'],
  papel: ['pedra', 'spock'],
  tesoura: ['papel', 'lagarto'],
  lagarto: ['papel', 'spock'],
  spock: ['pedra', 'tesoura'],
};

export interface RpsState {
  players: [string, string];
  options: RpsChoice[];
  target: number;
  current: Record<string, RpsChoice>;
  rounds: RpsRound[];
  score: Record<string, number>;
  winnerId: string | null;
}

export function duel(a: RpsChoice, b: RpsChoice): 1 | -1 | 0 {
  if (a === b) return 0;
  return BEATS[a].includes(b) ? 1 : -1;
}

export const rpsEngine: HiddenGameEngine<RpsState, RpsAction, RpsView> = {
  init(playerIds, variant) {
    const [a, b] = playerIds as [string, string];
    const lizard = variant === 'lagarto';
    return {
      players: [a, b],
      options: lizard ? [...RPS_CHOICES] : ['pedra', 'papel', 'tesoura'],
      target: variant === '3' ? 2 : 3,
      current: {},
      rounds: [],
      score: { [a]: 0, [b]: 0 },
      winnerId: null,
    };
  },

  parseAction(raw) {
    const o = asObject(raw);
    asEnum(o.type, ['choose'] as const, 'type');
    return { type: 'choose', choice: asEnum(o.choice, RPS_CHOICES, 'choice') };
  },

  act(s, p, a) {
    rule(!s.winnerId, 'Partida encerrada');
    rule(s.players.includes(p), 'Jogador fora da partida');
    rule(!s.current[p], 'Você já escolheu nesta rodada');
    rule(s.options.includes(a.choice), 'Opção indisponível nesta variante');
    const current = { ...s.current, [p]: a.choice };
    const [x, y] = s.players;
    if (!current[x] || !current[y]) return { ...s, current };
    const r = duel(current[x], current[y]);
    const winner = r === 0 ? null : r > 0 ? x : y;
    const score = { ...s.score };
    if (winner) score[winner] = (score[winner] ?? 0) + 1;
    const champion = s.players.find((pl) => (score[pl] ?? 0) >= s.target) ?? null;
    return {
      ...s,
      current: {},
      rounds: [...s.rounds, { choices: current, winner }],
      score,
      winnerId: champion,
    };
  },

  view(s, p) {
    return {
      me: p,
      options: s.options,
      target: s.target,
      score: s.score,
      myChoice: s.current[p] ?? null,
      chosen: Object.fromEntries(s.players.map((pl) => [pl, !!s.current[pl]])),
      rounds: s.rounds,
      winnerId: s.winnerId,
    };
  },

  activePlayers: (s) => (s.winnerId ? [] : s.players.filter((p) => !s.current[p])),
  result: (s) => (s.winnerId ? { winners: [s.winnerId] } : undefined),
  legalActions: (s, p) =>
    s.winnerId || s.current[p] ? [] : s.options.map((choice) => ({ type: 'choose' as const, choice })),
  onTimeout(s, playerIds, rng) {
    let next = s;
    for (const p of playerIds) {
      if (next.winnerId || next.current[p]) continue;
      next = rpsEngine.act(next, p, { type: 'choose', choice: pick(next.options, rng) }, rng);
    }
    return next;
  },
};
