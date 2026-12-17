import type { Card } from '@jogos/shared';

/** Estado autoritativo no servidor (apps/server/src/games/hearts/engine.ts). */
export const cardPoints = (c: Card) =>
  c.suit === 'copas' ? 1 : c.rank === 'Q' && c.suit === 'espadas' ? 13 : 0;
export const PASS_LABEL = {
  esquerda: 'à esquerda',
  direita: 'à direita',
  frente: 'à frente',
  nenhuma: '',
} as const;
