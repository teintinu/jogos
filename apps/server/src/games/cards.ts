import { type Card, RANKS_40, RANKS_52, type Rank, SUITS } from '@jogos/shared';
import { type Rng, shuffle } from './types.ts';

/** Baralho de 52 (ou 40) cartas, `copies` vezes, com `jokers` coringas por cópia. Ids únicos. */
export function buildDeck(opts: { ranks?: readonly Rank[]; copies?: number; jokers?: number } = {}): Card[] {
  const ranks = opts.ranks ?? RANKS_52;
  const copies = opts.copies ?? 1;
  const jokers = opts.jokers ?? 0;
  const out: Card[] = [];
  let id = 0;
  for (let c = 0; c < copies; c++) {
    for (const suit of SUITS) for (const rank of ranks) out.push({ rank, suit, id: id++ });
    for (let j = 0; j < jokers; j++) out.push({ rank: 'JOKER', suit: j % 2 ? 'copas' : 'espadas', id: id++ });
  }
  return out;
}

export const deck40 = () => buildDeck({ ranks: RANKS_40 });

export function shuffledDeck(rng: Rng, opts?: Parameters<typeof buildDeck>[0]): Card[] {
  return shuffle(buildDeck(opts), rng);
}

/** Distribui `n` cartas para cada jogador (em rodízio) e devolve o resto. */
export function deal(
  deck: readonly Card[],
  players: readonly string[],
  n: number,
): { hands: Record<string, Card[]>; rest: Card[] } {
  const hands: Record<string, Card[]> = Object.fromEntries(players.map((p) => [p, [] as Card[]]));
  let i = 0;
  for (let k = 0; k < n; k++) {
    for (const p of players) (hands[p] as Card[]).push(deck[i++] as Card);
  }
  return { hands, rest: deck.slice(i) };
}

/** Ordem natural para exibir mãos: naipe, depois valor. */
export function sortHand(cards: readonly Card[], rankOrder: readonly Rank[] = RANKS_52): Card[] {
  return [...cards].sort(
    (a, b) =>
      SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit) || rankOrder.indexOf(a.rank) - rankOrder.indexOf(b.rank),
  );
}

/** Valor numérico em sequência (A=1 … K=13). */
export function rankValue(rank: Rank): number {
  const i = RANKS_52.indexOf(rank);
  return i < 0 ? 0 : i + 1;
}

export function removeAt<T>(arr: readonly T[], indices: readonly number[]): { removed: T[]; rest: T[] } {
  const set = new Set(indices);
  const removed: T[] = [];
  const rest: T[] = [];
  arr.forEach((x, i) => (set.has(i) ? removed : rest).push(x));
  return { removed, rest };
}

export { RANKS_40 };
