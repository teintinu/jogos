import { describe, expect, test } from 'bun:test';
import { jugFillPercent, jugStatus } from './state';

describe('conta-gotas — helpers', () => {
  test('percentual do nível fica entre 0 e 100', () => {
    expect(jugFillPercent(0, 5)).toBe(0);
    expect(jugFillPercent(2, 5)).toBe(40);
    expect(jugFillPercent(9, 5)).toBe(100);
    expect(jugFillPercent(1, 0)).toBe(0);
  });
  test('status mostra medidas, movimentos e alvo', () => {
    expect(jugStatus(4, [3, 1], 2, false)).toBe('3 e 1 · 2 movimento(s) · alvo 4');
    expect(jugStatus(4, [0, 4], 6, true)).toBe('atingiu o alvo!');
  });
});
