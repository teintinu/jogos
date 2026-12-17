import { describe, expect, test } from 'bun:test';
import { PATH0, rotate, tokenCell } from './state';

describe('ludo (geometria)', () => {
  test('trilha com 52 casas únicas e vizinhas', () => {
    expect(new Set(PATH0.map((x) => x.join())).size).toBe(52);
    for (let i = 0; i < 52; i++) {
      const [a, b] = PATH0[i] as [number, number];
      const [c, d] = PATH0[(i + 1) % 52] as [number, number];
      expect(Math.abs(a - c) + Math.abs(b - d)).toBeLessThanOrEqual(2);
    }
  });
  test('rotação leva a saída de cada cor para o índice 13k', () => {
    for (let k = 0; k < 4; k++) expect(rotate([6, 1], k)).toEqual(PATH0[13 * k] as [number, number]);
    expect(tokenCell(1, 0, 0)).toEqual([1, 8]);
  });
});
