import type { ColorCard, ColorCardColor, ColorCardValue } from '@jogos/shared';
import { makeSheddingEngine } from '../shedding/engine.ts';

export const COLORS: readonly ColorCardColor[] = ['vermelho', 'amarelo', 'verde', 'azul'];

/** 108 cartas: por cor um 0 e dois de 1–9, pula, inverte e +2; 4 coringas e 4 +4. */
export function buildColorDeck(): ColorCard[] {
  const out: ColorCard[] = [];
  let id = 0;
  for (const color of COLORS) {
    out.push({ id: id++, color, value: '0' });
    const vals: ColorCardValue[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'pula', 'inverte', '+2'];
    for (const value of vals) for (let k = 0; k < 2; k++) out.push({ id: id++, color, value });
  }
  for (let k = 0; k < 4; k++) {
    out.push({ id: id++, color: null, value: 'coringa' });
    out.push({ id: id++, color: null, value: '+4' });
  }
  return out;
}

export const fourColorsEngine = makeSheddingEngine<ColorCard, ColorCardColor>({
  handSize: 7,
  buildDeck: buildColorDeck,
  isStartCard: (c) => c.color !== null && /^\d$/.test(c.value),
  suitOf: (c) => c.color,
  valueOf: (c) => c.value,
  isWild: (c) => c.color === null,
  effect: (c) =>
    c.value === 'pula'
      ? { skip: true }
      : c.value === 'inverte'
        ? { reverse: true }
        : c.value === '+2'
          ? { draw: 2 }
          : c.value === '+4'
            ? { draw: 4 }
            : {},
  canStack: (c, variant) => variant === 'acumula' && (c.value === '+2' || c.value === '+4'),
  stacking: (variant) => variant === 'acumula',
  wildChoices: COLORS,
  lastCallPenalty: 2,
  lastCallName: 'Última!',
  label: (c) => (c.color ? `${c.value} ${c.color}` : c.value),
});
