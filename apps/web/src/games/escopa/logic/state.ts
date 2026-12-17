import type { Card } from '@jogos/shared';

/** Valor na Escopa/Escova: Ás=1 … 7=7, Valete=8, Dama=9, Rei=10. Estado autoritativo no servidor. */
export function escopaValue(c: Card): number {
  if (c.rank === 'A') return 1;
  if (c.rank === 'J') return 8;
  if (c.rank === 'Q') return 9;
  if (c.rank === 'K') return 10;
  return Number(c.rank);
}

/** Existe alguma combinação da mesa que soma `target`? */
export function hasCombo(table: Card[], target: number): boolean {
  const rec = (i: number, sum: number): boolean =>
    sum === target ||
    (i < table.length &&
      sum < target &&
      (rec(i + 1, sum + escopaValue(table[i] as Card)) || rec(i + 1, sum)));
  return target > 0 && rec(0, 0);
}
