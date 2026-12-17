import { describe, expect, test } from 'bun:test';
import { gomoku, SIZE } from './state';

describe('gomoku', () => {
  const play = (variant: string, cells: number[]) => {
    let s = gomoku.init(variant);
    for (const cell of cells) s = gomoku.apply(s, { cell }, variant);
    return s;
  };
  test('cinco em linha vence', () => {
    const s = play('livre', [0, SIZE, 1, SIZE + 1, 2, SIZE + 2, 3, SIZE + 3, 4]);
    expect(gomoku.result(s, 'livre')).toEqual({ winner: 0 });
  });
  test('variante exato: seis não vence', () => {
    // X: 0,1,2,4,5 (falta o 3) e então 3 forma seis
    const s = play('exato', [0, 30, 1, 31, 2, 32, 4, 34, 5, 35, 3]);
    expect(gomoku.result(s, 'exato')).toBeUndefined();
    const s2 = play('livre', [0, 30, 1, 31, 2, 32, 4, 34, 5, 35, 3]);
    expect(gomoku.result(s2, 'livre')).toEqual({ winner: 0 });
  });
});
