import type { Card, PifeAction, PifeView } from '@jogos/shared';
import { buildDeck, rankValue, sortHand } from '../cards.ts';
import { asEnum, asInt, asObject, type HiddenGameEngine, nextSeat, pushLog, type Rng, rule, shuffle } from '../types.ts';

/**
 * Pife (Pif-Paf): dois baralhos sem coringa, 9 cartas. Na vez: compra (monte ou lixo) e descarta.
 * Bate quem, após comprar, conseguir descartar e ficar com 9 cartas formando 3 jogos de 3:
 * trinca (mesmo valor, naipes diferentes) ou sequência (mesmo naipe; Ás pode ser baixo ou alto).
 */
export interface PifeState {
  players: string[];
  deck: Card[];
  discard: Card[];
  hands: Record<string, Card[]>;
  turn: string;
  phase: 'draw' | 'discard' | 'over';
  winnerId: string | null;
  winningGroups: Card[][] | null;
  /** quem comprou do lixo não pode descartar a mesma carta */
  drawnFromDiscard: number | null;
  log: string[];
}

export function isGroup(cards: Card[]): boolean {
  if (cards.length !== 3) return false;
  const [a, b, c] = cards as [Card, Card, Card];
  if (a.rank === b.rank && b.rank === c.rank) return new Set(cards.map((x) => x.suit)).size === 3;
  if (a.suit !== b.suit || b.suit !== c.suit) return false;
  const vals = cards.map((x) => rankValue(x.rank)).sort((x, y) => x - y);
  const seq = (v: number[]) => v[1] === (v[0] as number) + 1 && v[2] === (v[1] as number) + 1;
  if (seq(vals)) return true;
  // Ás alto: Q-K-A
  const high = vals.map((v) => (v === 1 ? 14 : v)).sort((x, y) => x - y);
  return seq(high);
}

/** Tenta dividir 9 cartas em 3 jogos válidos. */
export function partition(cards: Card[]): Card[][] | null {
  if (cards.length === 0) return [];
  const [first, ...rest] = cards as [Card, ...Card[]];
  for (let i = 0; i < rest.length; i++) {
    for (let j = i + 1; j < rest.length; j++) {
      const g = [first, rest[i] as Card, rest[j] as Card];
      if (!isGroup(g)) continue;
      const remaining = rest.filter((_, k) => k !== i && k !== j);
      const sub = partition(remaining);
      if (sub) return [g, ...sub];
    }
  }
  return null;
}

function refill(s: PifeState, rng: Rng): PifeState {
  if (s.deck.length) return s;
  const keep = s.discard[s.discard.length - 1];
  const pile = s.discard.slice(0, -1);
  return { ...s, deck: shuffle(pile, rng), discard: keep ? [keep] : [] };
}

export const pifeEngine: HiddenGameEngine<PifeState, PifeAction, PifeView> = {
  init(playerIds, _variant, rng) {
    const deck = shuffle(buildDeck({ copies: 2 }), rng);
    const hands: Record<string, Card[]> = {};
    for (const p of playerIds) hands[p] = sortHand(deck.splice(0, 9));
    const discard = [deck.shift() as Card];
    return {
      players: [...playerIds],
      deck,
      discard,
      hands,
      turn: playerIds[0] as string,
      phase: 'draw',
      winnerId: null,
      winningGroups: null,
      drawnFromDiscard: null,
      log: [],
    };
  },

  parseAction(raw) {
    const o = asObject(raw);
    const type = asEnum(o.type, ['draw', 'discard', 'knock'] as const, 'type');
    if (type === 'draw') return { type, from: asEnum(o.from, ['deck', 'discard'] as const, 'from') };
    return { type, card: asInt(o.card, 'card', 0, 9) };
  },

  act(s, p, a, rng) {
    rule(s.phase !== 'over', 'Partida encerrada');
    rule(s.turn === p, 'Não é sua vez');
    const hand = s.hands[p] ?? [];
    if (a.type === 'draw') {
      rule(s.phase === 'draw', 'Você já comprou');
      if (a.from === 'discard') {
        rule(s.discard.length > 0, 'Lixo vazio');
        const card = s.discard[s.discard.length - 1] as Card;
        return {
          ...s,
          discard: s.discard.slice(0, -1),
          hands: { ...s.hands, [p]: sortHand([...hand, card]) },
          phase: 'discard',
          drawnFromDiscard: card.id ?? null,
          log: pushLog(s.log, `${p} pegou do lixo`),
        };
      }
      const t = refill(s, rng);
      const [card, ...deck] = t.deck;
      rule(card, 'Sem cartas para comprar');
      return { ...t, deck, hands: { ...t.hands, [p]: sortHand([...hand, card]) }, phase: 'discard', drawnFromDiscard: null };
    }

    rule(s.phase === 'discard', 'Compre uma carta primeiro');
    const card = hand[a.card];
    rule(card, 'Carta inválida');
    rule(card.id !== s.drawnFromDiscard || hand.length === 1, 'Não pode descartar a carta que pegou do lixo');
    const rest = hand.filter((_, i) => i !== a.card);
    if (a.type === 'knock') {
      const groups = partition(rest);
      rule(groups, 'Suas 9 cartas ainda não formam 3 jogos');
      return {
        ...s,
        hands: { ...s.hands, [p]: rest },
        discard: [...s.discard, card],
        phase: 'over',
        winnerId: p,
        winningGroups: groups,
        log: pushLog(s.log, `${p} bateu!`),
      };
    }
    return {
      ...s,
      hands: { ...s.hands, [p]: rest },
      discard: [...s.discard, card],
      phase: 'draw',
      turn: nextSeat(s.players, p),
      drawnFromDiscard: null,
    };
  },

  view(s, p) {
    return {
      me: p,
      players: s.players,
      hand: s.hands[p] ?? [],
      handCounts: Object.fromEntries(s.players.map((pl) => [pl, s.hands[pl]?.length ?? 0])),
      discardTop: s.discard[s.discard.length - 1] ?? null,
      deckCount: s.deck.length,
      turn: s.phase === 'over' ? null : s.turn,
      phase: s.phase,
      winnerId: s.winnerId,
      winningGroups: s.winningGroups,
      log: s.log.slice(-10),
    };
  },

  activePlayers: (s) => (s.phase === 'over' ? [] : [s.turn]),
  result: (s) => (s.winnerId ? { winners: [s.winnerId] } : undefined),
  legalActions(s, p) {
    if (s.phase === 'over' || s.turn !== p) return [];
    if (s.phase === 'draw') {
      const out: PifeAction[] = [{ type: 'draw', from: 'deck' }];
      if (s.discard.length) out.push({ type: 'draw', from: 'discard' });
      return out;
    }
    const hand = s.hands[p] ?? [];
    const out: PifeAction[] = [];
    hand.forEach((c, card) => {
      if (c.id === s.drawnFromDiscard) return;
      if (partition(hand.filter((_, i) => i !== card))) out.push({ type: 'knock', card });
      else out.push({ type: 'discard', card });
    });
    return out;
  },
  onTimeout(s, [p], rng) {
    if (!p) return s;
    let next = s.phase === 'draw' ? pifeEngine.act(s, p, { type: 'draw', from: 'deck' }, rng) : s;
    const acts = pifeEngine.legalActions(next, p, rng);
    const knock = acts.find((a) => a.type === 'knock');
    next = pifeEngine.act(next, p, knock ?? (acts.at(-1) as PifeAction), rng);
    return next;
  },
};
