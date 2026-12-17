import type { ColorCard, ColorCardColor } from '@jogos/shared';

/** Estado autoritativo no servidor (apps/server/src/games/fourcolors/engine.ts). */
export const COLORS: ColorCardColor[] = ['vermelho', 'amarelo', 'verde', 'azul'];
export const isWild = (c: ColorCard) => c.color === null;
