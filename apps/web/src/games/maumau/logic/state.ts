import { type Card, SUIT_SYMBOL, type Suit } from '@jogos/shared';

/** Estado autoritativo no servidor (apps/server/src/games/maumau/engine.ts). */
export const SUITS: Suit[] = ['ouros', 'espadas', 'copas', 'paus'];
export const isWild = (c: Card) => c.rank === 'J';
export const suitLabel = (s: Suit) => `${SUIT_SYMBOL[s]} ${s}`;
