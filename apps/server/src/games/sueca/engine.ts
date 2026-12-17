import type { Card, PlayedCard, SuecaAction, SuecaView, Suit } from '@jogos/shared';
import { deal, deck40, sortHand } from '../cards.ts';
import {
  asEnum,
  asInt,
  asObject,
  type HiddenGameEngine,
  nextSeat,
  pushLog,
  rule,
  shuffle,
  teamMembers,
  teamOf,
} from '../types.ts';

/** Ordem de força nos jogos portugueses (Sueca, Bisca): 2 < … < 6 < Q < J < K < 7 < Ás. */
export const PT_ORDER: Card['rank'][] = ['2', '3', '4', '5', '6', 'Q', 'J', 'K', '7', 'A'];
export const PT_POINTS: Partial<Record<Card['rank'], number>> = { A: 11, '7': 10, K: 4, J: 3, Q: 2 };
export const ptPoints = (c: Card) => PT_POINTS[c.rank] ?? 0;

/** Vencedor da vaza: maior trunfo, senão maior carta do naipe de saída. */
export function trickWinner(trick: PlayedCard[], trump: Suit): string {
  const lead = (trick[0] as PlayedCard).card.suit;
  const score = (t: PlayedCard) =>
    (t.card.suit === trump ? 100 : t.card.suit === lead ? 50 : 0) + PT_ORDER.indexOf(t.card.rank);
  return trick.reduce((best, t) => (score(t) > score(best) ? t : best)).playerId;
}

export interface SuecaState {
  players: string[];
  hands: Record<string, Card[]>;
  trump: Card;
  trumpHolder: string;
  dealer: string;
  trick: PlayedCard[];
  lastTrick: { cards: PlayedCard[]; winner: string } | null;
  turn: string;
  handPoints: [number, number];
  games: [number, number];
  target: number;
  handNumber: number;
  over: boolean;
  log: string[];
}

function newHand(s: SuecaState, dealer: string, rng: () => number): SuecaState {
  const deck = shuffle(deck40(), rng);
  const { hands } = deal(deck, s.players, 10);
  // trunfo = última carta do baralho, que fica com quem dá as cartas
  const holder = dealer;
  const trump = deck[39] as Card;
  // garante que a carta de trunfo esteja na mão do "dador"
  const owner = s.players.find((p) => hands[p]?.some((c) => c.id === trump.id)) as string;
  if (owner !== holder) {
    const give = hands[holder]?.[0] as Card;
    hands[holder] = [...(hands[holder] ?? []).slice(1), trump];
    hands[owner] = [...(hands[owner] ?? []).filter((c) => c.id !== trump.id), give];
  }
  for (const p of s.players) hands[p] = sortHand(hands[p] ?? [], PT_ORDER);
  return {
    ...s,
    hands,
    trump,
    trumpHolder: holder,
    dealer,
    trick: [],
    lastTrick: null,
    turn: nextSeat(s.players, dealer),
    handPoints: [0, 0],
    handNumber: s.handNumber + 1,
    log: pushLog(s.log, `Mão ${s.handNumber + 1}: trunfo ${trump.suit}`),
  };
}

export function suecaPlayable(s: { hands: Record<string, Card[]>; trick: PlayedCard[] }, p: string): number[] {
  const hand = s.hands[p] ?? [];
  const all = hand.map((_, i) => i);
  if (!s.trick.length) return all;
  const lead = (s.trick[0] as PlayedCard).card.suit;
  const follow = all.filter((i) => hand[i]?.suit === lead);
  return follow.length ? follow : all;
}

export const suecaEngine: HiddenGameEngine<SuecaState, SuecaAction, SuecaView> = {
  init(playerIds, variant, rng) {
    const base = {
      players: [...playerIds],
      hands: {},
      trump: { rank: 'A', suit: 'ouros' },
      trumpHolder: playerIds[0] as string,
      dealer: playerIds[3] as string,
      trick: [],
      lastTrick: null,
      turn: playerIds[0] as string,
      handPoints: [0, 0],
      games: [0, 0],
      target: Number(variant) || 4,
      handNumber: 0,
      over: false,
      log: [],
    } as SuecaState;
    return newHand(base, playerIds[3] as string, rng);
  },

  parseAction(raw) {
    const o = asObject(raw);
    asEnum(o.type, ['play'] as const, 'type');
    return { type: 'play', card: asInt(o.card, 'card', 0, 9) };
  },

  act(s, p, a, rng) {
    rule(!s.over, 'Partida encerrada');
    rule(s.turn === p, 'Não é sua vez');
    rule(suecaPlayable(s, p).includes(a.card), 'Você precisa seguir o naipe');
    const hand = s.hands[p] ?? [];
    const card = hand[a.card] as Card;
    const trick = [...s.trick, { playerId: p, card }];
    let next: SuecaState = {
      ...s,
      hands: { ...s.hands, [p]: hand.filter((_, i) => i !== a.card) },
      trick,
      turn: nextSeat(s.players, p),
    };
    if (trick.length < 4) return next;

    const winner = trickWinner(trick, s.trump.suit);
    const pts = trick.reduce((acc, t) => acc + ptPoints(t.card), 0);
    const handPoints: [number, number] = [...s.handPoints];
    handPoints[teamOf(s.players, winner) as 0 | 1] += pts;
    next = { ...next, trick: [], lastTrick: { cards: trick, winner }, turn: winner, handPoints };
    if ((next.hands[winner] ?? []).length) return next;

    // fim da mão
    const [a0, a1] = handPoints;
    const games: [number, number] = [...s.games];
    let msg = 'Empate 60 a 60';
    if (a0 !== a1) {
      const w = a0 > a1 ? 0 : 1;
      const pts2 = Math.max(a0, a1);
      const value = pts2 === 120 ? 4 : pts2 > 90 ? 2 : 1;
      games[w] += value;
      msg = `Dupla ${w + 1} venceu a mão com ${pts2} pontos (+${value})`;
    }
    const over = games.some((g) => g >= s.target);
    const done = { ...next, games, over, log: pushLog(next.log, msg) };
    return over ? done : newHand(done, nextSeat(s.players, s.dealer), rng);
  },

  view(s, p) {
    return {
      me: p,
      players: s.players,
      hand: s.hands[p] ?? [],
      handCounts: Object.fromEntries(s.players.map((pl) => [pl, s.hands[pl]?.length ?? 0])),
      trick: s.trick,
      lastTrick: s.lastTrick,
      turn: s.over ? null : s.turn,
      playable: s.over || s.turn !== p ? [] : suecaPlayable(s, p),
      log: s.log.slice(-10),
      trump: s.trump,
      trumpHolder: s.trumpHolder,
      handPoints: s.handPoints,
      games: s.games,
      target: s.target,
      handNumber: s.handNumber,
      over: s.over,
    };
  },

  activePlayers: (s) => (s.over ? [] : [s.turn]),
  result(s) {
    if (!s.over) return undefined;
    const w = s.games[0] >= s.target ? 0 : 1;
    return { winners: teamMembers(s.players, w) };
  },
  legalActions: (s, p) => (s.over || s.turn !== p ? [] : suecaPlayable(s, p).map((card) => ({ type: 'play' as const, card }))),
  onTimeout(s, [p], rng) {
    if (!p) return s;
    const [i] = suecaPlayable(s, p);
    return suecaEngine.act(s, p, { type: 'play', card: i ?? 0 }, rng);
  },
};
