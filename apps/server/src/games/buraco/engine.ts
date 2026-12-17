import type { Card } from '@jogos/shared';
import { makeRummyEngine } from '../rummy/engine.ts';

/** Pontos das cartas no Buraco/Tranca: Ás 15, 2 (curinga) 10, 8 a K 10, 3 a 7 5. */
export function rummyCardValue(c: Card): number {
  if (c.rank === 'A') return 15;
  if (c.rank === '2') return 10;
  if (['8', '9', '10', 'J', 'Q', 'K'].includes(c.rank)) return 10;
  return 5;
}

/**
 * Buraco: jogos em SEQUÊNCIA do mesmo naipe; o 2 é curinga (no máximo 1 por jogo).
 * Fechado: só pega o lixo se usar a carta do topo. Batida exige morto e canastra limpa.
 */
export const buracoEngine = makeRummyEngine({
  meldKind: 'sequence',
  redThrees: false,
  blackThreeLocks: false,
  mustUseTop: (variant) => variant !== 'aberto',
  cleanCanastraToGoOut: true,
  cardValue: rummyCardValue,
  target: 1000,
  maxHands: 8,
});
