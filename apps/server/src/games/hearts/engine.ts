import type { Card, HeartsAction, HeartsView, PlayedCard } from '@jogos/shared';
import { deal, removeAt, shuffledDeck, sortHand } from '../cards.ts';
import {
  asEnum,
  asInt,
  asIntArray,
  asObject,
  type HiddenGameEngine,
  nextSeat,
  pushLog,
  rule,
  shuffle,
} from '../types.ts';

/** Ordem para vazas (2 baixo … Ás alto). */
export const HIGH = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const PASS_DIRS = ['esquerda', 'direita', 'frente', 'nenhuma'] as const;

export interface HeartsState {
  players: string[];
  phase: 'pass' | 'play' | 'over';
  hands: Record<string, Card[]>;
  passing: Record<string, Card[]>;
  received: Record<string, Card[]>;
  trick: PlayedCard[];
  lastTrick: { cards: PlayedCard[]; winner: string } | null;
  turn: string;
  heartsBroken: boolean;
  firstTrick: boolean;
  taken: Record<string, Card[]>;
  scores: Record<string, number>;
  target: number;
  handNumber: number;
  log: string[];
}

export const isQS = (c: Card) => c.rank === 'Q' && c.suit === 'espadas';
export const cardPoints = (c: Card) => (c.suit === 'copas' ? 1 : isQS(c) ? 13 : 0);
const is2C = (c: Card) => c.rank === '2' && c.suit === 'paus';

function passDir(s: HeartsState) {
  return PASS_DIRS[(s.handNumber - 1) % 4] as (typeof PASS_DIRS)[number];
}

function newHand(s: HeartsState, rng: () => number): HeartsState {
  const handNumber = s.handNumber + 1;
  const { hands } = deal(shuffledDeck(rng), s.players, 13);
  for (const p of s.players) hands[p] = sortHand(hands[p] ?? [], HIGH as Card['rank'][]);
  const base: HeartsState = {
    ...s,
    handNumber,
    hands,
    passing: {},
    received: {},
    trick: [],
    lastTrick: null,
    heartsBroken: false,
    firstTrick: true,
    taken: Object.fromEntries(s.players.map((p) => [p, []])),
    log: pushLog(s.log, `Mão ${handNumber}`),
  };
  const withDir = { ...base, phase: 'pass' as const };
  return passDir(withDir) === 'nenhuma' ? startPlay({ ...withDir, phase: 'play' }) : withDir;
}

function startPlay(s: HeartsState): HeartsState {
  const starter = s.players.find((p) => s.hands[p]?.some(is2C)) as string;
  return { ...s, phase: 'play', turn: starter };
}

export function playableIndices(s: HeartsState, p: string): number[] {
  if (s.phase !== 'play' || s.turn !== p) return [];
  const hand = s.hands[p] ?? [];
  const all = hand.map((_, i) => i);
  if (s.firstTrick && s.trick.length === 0) return all.filter((i) => is2C(hand[i] as Card));
  if (s.trick.length) {
    const lead = (s.trick[0] as PlayedCard).card.suit;
    const follow = all.filter((i) => hand[i]?.suit === lead);
    if (follow.length) return follow;
    if (s.firstTrick) {
      const safe = all.filter((i) => cardPoints(hand[i] as Card) === 0);
      if (safe.length) return safe;
    }
    return all;
  }
  if (!s.heartsBroken) {
    const nonHearts = all.filter((i) => hand[i]?.suit !== 'copas');
    if (nonHearts.length) return nonHearts;
  }
  return all;
}

function scoreHand(s: HeartsState): HeartsState {
  const pts = Object.fromEntries(s.players.map((p) => [p, (s.taken[p] ?? []).reduce((a, c) => a + cardPoints(c), 0)]));
  const shooter = s.players.find((p) => pts[p] === 26);
  const scores = { ...s.scores };
  const log = [...s.log];
  for (const p of s.players) {
    const add = shooter ? (p === shooter ? 0 : 26) : (pts[p] ?? 0);
    scores[p] = (scores[p] ?? 0) + add;
  }
  if (shooter) log.push(`${shooter} deu o tiro na lua! 🌙`);
  const over = s.players.some((p) => (scores[p] ?? 0) >= s.target);
  return { ...s, scores, log: pushLog(log, 'Fim da mão'), phase: over ? 'over' : s.phase };
}

export const heartsEngine: HiddenGameEngine<HeartsState, HeartsAction, HeartsView> = {
  init(playerIds, variant, rng) {
    const base: HeartsState = {
      players: [...playerIds],
      phase: 'pass',
      hands: {},
      passing: {},
      received: {},
      trick: [],
      lastTrick: null,
      turn: playerIds[0] as string,
      heartsBroken: false,
      firstTrick: true,
      taken: {},
      scores: Object.fromEntries(playerIds.map((p) => [p, 0])),
      target: variant === '50' ? 50 : 100,
      handNumber: 0,
      log: [],
    };
    return newHand(base, rng);
  },

  parseAction(raw) {
    const o = asObject(raw);
    const type = asEnum(o.type, ['pass', 'play'] as const, 'type');
    if (type === 'pass') return { type, cards: asIntArray(o.cards, 'cards', 3) };
    return { type, card: asInt(o.card, 'card', 0, 12) };
  },

  act(s, p, a, rng) {
    rule(s.players.includes(p), 'Jogador fora da partida');
    rule(s.phase !== 'over', 'Partida encerrada');
    if (a.type === 'pass') {
      rule(s.phase === 'pass', 'Não é hora de trocar cartas');
      rule(!s.passing[p], 'Você já escolheu suas cartas');
      rule(new Set(a.cards).size === 3, 'Escolha exatamente 3 cartas');
      const hand = s.hands[p] ?? [];
      rule(a.cards.every((i) => i >= 0 && i < hand.length), 'Carta inválida');
      const { removed, rest } = removeAt(hand, a.cards);
      const next = { ...s, passing: { ...s.passing, [p]: removed }, hands: { ...s.hands, [p]: rest } };
      if (!s.players.every((pl) => next.passing[pl])) return next;
      // todos escolheram: troca
      const step = { esquerda: 1, direita: -1, frente: 2, nenhuma: 0 }[passDir(s)];
      const hands = { ...next.hands };
      const received: Record<string, Card[]> = {};
      for (const from of s.players) {
        const to = nextSeat(s.players, from, step);
        received[to] = next.passing[from] ?? [];
        hands[to] = sortHand([...(hands[to] ?? []), ...(next.passing[from] ?? [])], HIGH as Card['rank'][]);
      }
      return startPlay({ ...next, hands, received, passing: {} });
    }

    rule(s.phase === 'play', 'Aguarde a troca de cartas');
    rule(s.turn === p, 'Não é sua vez');
    rule(playableIndices(s, p).includes(a.card), 'Você não pode jogar essa carta agora');
    const hand = s.hands[p] ?? [];
    const card = hand[a.card] as Card;
    const trick = [...s.trick, { playerId: p, card }];
    let next: HeartsState = {
      ...s,
      hands: { ...s.hands, [p]: hand.filter((_, i) => i !== a.card) },
      trick,
      heartsBroken: s.heartsBroken || card.suit === 'copas',
      turn: nextSeat(s.players, p),
    };
    if (trick.length < s.players.length) return next;

    const lead = (trick[0] as PlayedCard).card.suit;
    const winner = trick
      .filter((t) => t.card.suit === lead)
      .reduce((best, t) => (HIGH.indexOf(t.card.rank) > HIGH.indexOf(best.card.rank) ? t : best)).playerId;
    next = {
      ...next,
      trick: [],
      lastTrick: { cards: trick, winner },
      turn: winner,
      firstTrick: false,
      taken: { ...next.taken, [winner]: [...(next.taken[winner] ?? []), ...trick.map((t) => t.card)] },
    };
    if ((next.hands[winner] ?? []).length > 0) return next;
    const scored = scoreHand(next);
    return scored.phase === 'over' ? scored : newHand(scored, rng);
  },

  view(s, p) {
    return {
      me: p,
      players: s.players,
      hand: s.hands[p] ?? [],
      handCounts: Object.fromEntries(s.players.map((pl) => [pl, s.hands[pl]?.length ?? 0])),
      trick: s.trick,
      lastTrick: s.lastTrick,
      turn: s.phase === 'play' ? s.turn : null,
      playable: playableIndices(s, p),
      log: s.log.slice(-10),
      phase: s.phase,
      passDir: passDir(s),
      passed: Object.fromEntries(s.players.map((pl) => [pl, !!s.passing[pl]])),
      received: s.received[p] ?? [],
      heartsBroken: s.heartsBroken,
      handPoints: Object.fromEntries(s.players.map((pl) => [pl, (s.taken[pl] ?? []).reduce((a, c) => a + cardPoints(c), 0)])),
      scores: s.scores,
      target: s.target,
      handNumber: s.handNumber,
    };
  },

  activePlayers(s) {
    if (s.phase === 'pass') return s.players.filter((p) => !s.passing[p]);
    if (s.phase === 'play') return [s.turn];
    return [];
  },

  result(s) {
    if (s.phase !== 'over') return undefined;
    const low = Math.min(...s.players.map((p) => s.scores[p] ?? 0));
    return { winners: s.players.filter((p) => (s.scores[p] ?? 0) === low) };
  },

  legalActions(s, p, rng) {
    if (s.phase === 'pass' && !s.passing[p]) {
      const idx = shuffle((s.hands[p] ?? []).map((_, i) => i), rng).slice(0, 3);
      return [{ type: 'pass', cards: idx }];
    }
    return playableIndices(s, p).map((card) => ({ type: 'play' as const, card }));
  },

  onTimeout(s, playerIds, rng) {
    let next = s;
    for (const p of playerIds) {
      const [a] = heartsEngine.legalActions(next, p, rng);
      if (a) next = heartsEngine.act(next, p, a, rng);
    }
    return next;
  },
};
