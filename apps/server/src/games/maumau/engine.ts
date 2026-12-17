import { type Card, cardLabel, SUITS, type Suit } from '@jogos/shared';
import { buildDeck } from '../cards.ts';
import { makeSheddingEngine } from '../shedding/engine.ts';

/** Mau Mau: 7 faz o próximo comprar 2 (acumulável com outro 7), 8 pula, Valete escolhe o naipe. */
export const mauMauEngine = makeSheddingEngine<Card & { id: number }, Suit>({
  handSize: 5,
  buildDeck: () => buildDeck() as (Card & { id: number })[],
  isStartCard: (c) => !['7', '8', 'J'].includes(c.rank),
  suitOf: (c) => c.suit,
  valueOf: (c) => c.rank,
  isWild: (c) => c.rank === 'J',
  effect: (c) => (c.rank === '7' ? { draw: 2 } : c.rank === '8' ? { skip: true } : {}),
  // 7 sempre acumula no Mau Mau (a regra "acumula" é a padrão do jogo)
  canStack: (c) => c.rank === '7',
  stacking: () => true,
  wildChoices: SUITS,
  lastCallPenalty: 1,
  lastCallName: 'Mau!',
  label: cardLabel,
});
