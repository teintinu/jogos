/** Baralho francês/português. Jogos de 40 cartas (Truco, Sueca, Bisca, Escopa) usam um subconjunto. */
export type Suit = 'ouros' | 'espadas' | 'copas' | 'paus';
export type Rank =
  | 'A'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K'
  | 'JOKER';

export interface Card {
  rank: Rank;
  suit: Suit;
  /** Identificador único no baralho (necessário quando há baralhos duplicados). */
  id?: number;
}

export const SUITS: readonly Suit[] = ['ouros', 'espadas', 'copas', 'paus'];
export const RANKS_52: readonly Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const RANKS_40: readonly Rank[] = ['A', '2', '3', '4', '5', '6', '7', 'J', 'Q', 'K'];

export const SUIT_SYMBOL: Record<Suit, string> = {
  ouros: '♦',
  espadas: '♠',
  copas: '♥',
  paus: '♣',
};

export const isRed = (c: Card) => c.suit === 'ouros' || c.suit === 'copas';

export function cardLabel(card: Card): string {
  if (card.rank === 'JOKER') return '🃏';
  return `${card.rank}${SUIT_SYMBOL[card.suit]}`;
}

export function sameCard(a: Card, b: Card): boolean {
  return a.id !== undefined && b.id !== undefined
    ? a.id === b.id
    : a.rank === b.rank && a.suit === b.suit;
}

/* ------------------------------------------------------------------ Quatro Cores (estilo "um!") */

export type ColorCardColor = 'vermelho' | 'amarelo' | 'verde' | 'azul';
export type ColorCardValue =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'pula'
  | 'inverte'
  | '+2'
  | 'coringa'
  | '+4';

export interface ColorCard {
  id: number;
  /** null = coringa (sem cor até ser jogado). */
  color: ColorCardColor | null;
  value: ColorCardValue;
}
