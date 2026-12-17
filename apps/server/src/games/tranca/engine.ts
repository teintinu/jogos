import { makeRummyEngine } from '../rummy/engine.ts';
import { rummyCardValue } from '../buraco/engine.ts';

/**
 * Tranca: jogos do MESMO VALOR; o 2 é curinga (no máximo 1 por jogo).
 * 3 vermelho: vai direto para a mesa (+100) e o jogador compra outra.
 * 3 preto: não forma jogo; descartado, "tranca" o lixo para o próximo jogador.
 * Para pegar o lixo é preciso usar a carta do topo. Batida exige morto e uma canastra.
 */
export const trancaEngine = makeRummyEngine({
  meldKind: 'set',
  redThrees: true,
  blackThreeLocks: true,
  mustUseTop: () => true,
  cleanCanastraToGoOut: false,
  cardValue: rummyCardValue,
  target: 1000,
  maxHands: 8,
});
