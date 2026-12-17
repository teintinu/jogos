import type { BurroAction, BurroView, Card } from '@jogos/shared';
import { RANKS_52 } from '@jogos/shared';
import { shuffledDeck, sortHand } from '../cards.ts';
import { asEnum, asInt, asObject, type HiddenGameEngine, nextSeat, pushLog, rule } from '../types.ts';

/**
 * Burro: quem puxa a rodada joga qualquer carta; os outros precisam seguir o naipe.
 * Sem o naipe, compra do monte até conseguir. Monte vazio: passa a vez nesta rodada.
 * A maior carta do naipe vence a rodada e puxa a seguinte; as cartas da rodada saem do jogo.
 * Quem esvaziar a mão sai (está salvo). O último com cartas é o BURRO.
 */
export const HIGH: Card['rank'][] = [...RANKS_52.slice(1), 'A'];

export interface BurroState {
  players: string[];
  deck: Card[];
  hands: Record<string, Card[]>;
  trick: { playerId: string; card: Card }[];
  passed: string[];
  turn: string;
  finished: string[];
  loser: string | null;
  log: string[];
}

const inGame = (s: BurroState) => s.players.filter((p) => !s.finished.includes(p));

/** Próximo jogador ainda com cartas. */
function nextActive(s: BurroState, from: string): string {
  let p = from;
  for (let i = 0; i < s.players.length; i++) {
    p = nextSeat(s.players, p);
    if (!s.finished.includes(p)) return p;
  }
  return from;
}

export function burroPlayable(s: BurroState, p: string): number[] {
  if (s.loser || s.turn !== p) return [];
  const hand = s.hands[p] ?? [];
  if (!s.trick.length) return hand.map((_, i) => i);
  const lead = s.trick[0]?.card.suit;
  return hand.flatMap((c, i) => (c.suit === lead ? [i] : []));
}

/** Marca quem esvaziou a mão e encerra se só resta um. */
function settle(s: BurroState): BurroState {
  const finished = [...s.finished];
  for (const p of s.players) {
    if (!finished.includes(p) && !(s.hands[p] ?? []).length) finished.push(p);
  }
  const left = s.players.filter((p) => !finished.includes(p));
  const next = { ...s, finished };
  if (left.length <= 1) return { ...next, loser: left[0] ?? null, log: pushLog(s.log, left[0] ? `${left[0]} é o burro! 🫏` : 'Empate') };
  return next;
}

/** A rodada fecha quando todos os que estão no jogo jogaram ou passaram. */
function roundDone(s: BurroState): boolean {
  const acted = new Set([...s.trick.map((t) => t.playerId), ...s.passed]);
  return inGame(s).every((pl) => acted.has(pl));
}

function closeTrick(s: BurroState): BurroState {
  const lead = s.trick[0]?.card.suit;
  const winner = s.trick
    .filter((t) => t.card.suit === lead)
    .reduce((b, t) => (HIGH.indexOf(t.card.rank) > HIGH.indexOf(b.card.rank) ? t : b)).playerId;
  const next = settle({ ...s, trick: [], passed: [], log: pushLog(s.log, `${winner} venceu a rodada`) });
  if (next.loser !== null || inGame(next).length <= 1) return next;
  return { ...next, turn: next.finished.includes(winner) ? nextActive(next, winner) : winner };
}

export const burroEngine: HiddenGameEngine<BurroState, BurroAction, BurroView> = {
  init(playerIds, _variant, rng) {
    const deck = shuffledDeck(rng);
    const hands: Record<string, Card[]> = {};
    for (const p of playerIds) hands[p] = sortHand(deck.splice(0, 5), HIGH);
    return {
      players: [...playerIds],
      deck,
      hands,
      trick: [],
      passed: [],
      turn: playerIds[0] as string,
      finished: [],
      loser: null,
      log: [],
    };
  },

  parseAction(raw) {
    const o = asObject(raw);
    const type = asEnum(o.type, ['play', 'draw', 'pass'] as const, 'type');
    return type === 'play' ? { type, card: asInt(o.card, 'card', 0, 60) } : { type };
  },

  act(s, p, a) {
    rule(!s.loser, 'Partida encerrada');
    rule(s.turn === p, 'Não é sua vez');
    const hand = s.hands[p] ?? [];
    const canFollow = burroPlayable(s, p).length > 0;

    if (a.type === 'draw') {
      rule(!canFollow, 'Você tem carta do naipe');
      rule(s.deck.length > 0, 'O monte acabou: pegue as cartas da mesa');
      const [card, ...deck] = s.deck;
      return { ...s, deck, hands: { ...s.hands, [p]: sortHand([...hand, card as Card], HIGH) } };
    }
    if (a.type === 'pass') {
      rule(!canFollow && s.deck.length === 0 && s.trick.length > 0, 'Só pode passar sem carta do naipe e sem monte');
      const next = { ...s, passed: [...s.passed, p], log: pushLog(s.log, `${p} passou (sem o naipe)`) };
      return roundDone(next) ? closeTrick(next) : { ...next, turn: nextActive(next, p) };
    }

    rule(burroPlayable(s, p).includes(a.card), 'Você precisa seguir o naipe');
    const card = hand[a.card] as Card;
    const next: BurroState = {
      ...s,
      hands: { ...s.hands, [p]: hand.filter((_, i) => i !== a.card) },
      trick: [...s.trick, { playerId: p, card }],
    };
    return roundDone(next) ? closeTrick(next) : { ...next, turn: nextActive(next, p) };
  },

  view(s, p) {
    const playable = burroPlayable(s, p);
    return {
      me: p,
      players: s.players,
      hand: s.hands[p] ?? [],
      handCounts: Object.fromEntries(s.players.map((pl) => [pl, s.hands[pl]?.length ?? 0])),
      trick: s.trick,
      leadSuit: s.trick[0]?.card.suit ?? null,
      turn: s.loser ? null : s.turn,
      playable,
      mustDraw: !s.loser && s.turn === p && !playable.length,
      passed: s.passed,
      deckCount: s.deck.length,
      finished: s.finished,
      loser: s.loser,
      log: s.log.slice(-10),
    };
  },

  activePlayers: (s) => (s.loser !== null || inGame(s).length <= 1 ? [] : [s.turn]),
  result(s) {
    if (s.loser === null && inGame(s).length > 1) return undefined;
    return { winners: s.players.filter((p) => p !== s.loser) };
  },
  legalActions(s, p) {
    if (s.turn !== p || s.loser) return [];
    const pl = burroPlayable(s, p);
    if (pl.length) return pl.map((card) => ({ type: 'play' as const, card }));
    return s.deck.length ? [{ type: 'draw' }] : [{ type: 'pass' }];
  },
  onTimeout(s, [p], rng) {
    if (!p) return s;
    let next = s;
    for (let guard = 0; guard < 60 && next.turn === p && !next.loser; guard++) {
      const [a] = burroEngine.legalActions(next, p, rng);
      if (!a) break;
      next = burroEngine.act(next, p, a, rng);
      if (a.type === 'play' || a.type === 'pass') break;
    }
    return next;
  },
};
