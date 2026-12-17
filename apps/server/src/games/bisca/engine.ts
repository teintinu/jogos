import type { BiscaAction, BiscaView, Card, PlayedCard } from '@jogos/shared';
import { deck40 } from '../cards.ts';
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
import { ptPoints, trickWinner } from '../sueca/engine.ts';

/**
 * Bisca de 3 cartas (2 jogadores ou duplas). Trunfo virado do baralho (é a última carta a ser
 * comprada). Não é obrigatório seguir naipe. Depois de cada vaza, o vencedor compra primeiro.
 * Mão vencida com mais de 60 pontos; partida até 2 mãos vencidas.
 */
export interface BiscaState {
  players: string[];
  deck: Card[];
  trump: Card;
  hands: Record<string, Card[]>;
  trick: PlayedCard[];
  lastTrick: { cards: PlayedCard[]; winner: string } | null;
  turn: string;
  starter: string;
  handPoints: number[];
  wins: number[];
  target: number;
  over: boolean;
  log: string[];
}

const teamCount = (s: { players: string[] }) => (s.players.length === 4 ? 2 : s.players.length);

function newDeal(s: BiscaState, starter: string, rng: () => number): BiscaState {
  const deck = shuffle(deck40(), rng);
  const trump = deck[deck.length - 1] as Card;
  const hands: Record<string, Card[]> = {};
  let i = 0;
  // distribui a partir de quem começa
  const order = [...s.players.slice(s.players.indexOf(starter)), ...s.players.slice(0, s.players.indexOf(starter))];
  for (const p of order) hands[p] = deck.slice(i, (i += 3));
  return {
    ...s,
    deck: deck.slice(i),
    trump,
    hands,
    trick: [],
    lastTrick: null,
    turn: starter,
    starter,
    handPoints: Array(teamCount(s)).fill(0),
    log: pushLog(s.log, `Nova mão — trunfo: ${trump.rank} de ${trump.suit}`),
  };
}

export const biscaEngine: HiddenGameEngine<BiscaState, BiscaAction, BiscaView> = {
  init(playerIds, _variant, rng) {
    const base = {
      players: [...playerIds],
      deck: [],
      trump: { rank: 'A', suit: 'ouros' },
      hands: {},
      trick: [],
      lastTrick: null,
      turn: playerIds[0] as string,
      starter: playerIds[0] as string,
      handPoints: [],
      wins: Array(playerIds.length === 4 ? 2 : playerIds.length).fill(0),
      target: 2,
      over: false,
      log: [],
    } as BiscaState;
    return newDeal(base, playerIds[0] as string, rng);
  },

  parseAction(raw) {
    const o = asObject(raw);
    asEnum(o.type, ['play'] as const, 'type');
    return { type: 'play', card: asInt(o.card, 'card', 0, 2) };
  },

  act(s, p, a, rng) {
    rule(!s.over, 'Partida encerrada');
    rule(s.turn === p, 'Não é sua vez');
    const hand = s.hands[p] ?? [];
    rule(a.card < hand.length, 'Carta inválida');
    const card = hand[a.card] as Card;
    const trick = [...s.trick, { playerId: p, card }];
    let next: BiscaState = {
      ...s,
      hands: { ...s.hands, [p]: hand.filter((_, i) => i !== a.card) },
      trick,
      turn: nextSeat(s.players, p),
    };
    if (trick.length < s.players.length) return next;

    const winner = trickWinner(trick, s.trump.suit);
    const handPoints = [...s.handPoints];
    handPoints[teamOf(s.players, winner)] = (handPoints[teamOf(s.players, winner)] ?? 0) + trick.reduce((x, t) => x + ptPoints(t.card), 0);
    // compra: vencedor primeiro, depois na ordem
    const deck = [...next.deck];
    const hands = { ...next.hands };
    for (let k = 0; k < s.players.length && deck.length; k++) {
      const pl = nextSeat(s.players, winner, k);
      hands[pl] = [...(hands[pl] ?? []), deck.shift() as Card];
    }
    next = { ...next, deck, hands, trick: [], lastTrick: { cards: trick, winner }, turn: winner, handPoints };
    if (s.players.some((pl) => (hands[pl] ?? []).length)) return next;

    // fim da mão
    const max = Math.max(...handPoints);
    const leaders = handPoints.flatMap((v, i) => (v === max ? [i] : []));
    const wins = [...s.wins];
    let msg = 'Mão empatada';
    if (leaders.length === 1) {
      const w = leaders[0] as number;
      wins[w] = (wins[w] ?? 0) + 1;
      msg = `Mão vencida com ${max} pontos`;
    }
    const over = wins.some((x) => x >= s.target);
    const done = { ...next, wins, over, log: pushLog(next.log, msg) };
    return over ? done : newDeal(done, nextSeat(s.players, s.starter), rng);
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
      playable: s.over || s.turn !== p ? [] : (s.hands[p] ?? []).map((_, i) => i),
      log: s.log.slice(-10),
      trump: s.trump,
      trumpSuit: s.trump.suit,
      deckCount: s.deck.length,
      handPoints: s.handPoints,
      wins: s.wins,
      teams: teamCount(s),
      target: s.target,
      over: s.over,
    };
  },

  activePlayers: (s) => (s.over ? [] : [s.turn]),
  result(s) {
    if (!s.over) return undefined;
    const w = s.wins.findIndex((x) => x >= s.target);
    return { winners: s.players.length === 4 ? teamMembers(s.players, w) : [s.players[w] as string] };
  },
  legalActions: (s, p) =>
    s.over || s.turn !== p ? [] : (s.hands[p] ?? []).map((_, card) => ({ type: 'play' as const, card })),
  onTimeout: (s, [p], rng) => (p ? biscaEngine.act(s, p, { type: 'play', card: 0 }, rng) : s),
};
