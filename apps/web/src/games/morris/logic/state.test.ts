import { describe, expect, test } from 'bun:test';
import { randomPerfectPlayout } from '../../perfect';
import { ADJ, legal, MILLS, morris } from './state';

describe('trilha', () => {
  test('estrutura do tabuleiro', () => {
    expect(MILLS).toHaveLength(16);
    expect(ADJ.flat()).toHaveLength(64); // 32 arestas × 2
  });
  test('formar trilha exige remover peça', () => {
    let s = morris.init('nove');
    s = morris.apply(s, { from: null, to: 0 }, 'nove');
    s = morris.apply(s, { from: null, to: 8 }, 'nove');
    s = morris.apply(s, { from: null, to: 1 }, 'nove');
    s = morris.apply(s, { from: null, to: 9 }, 'nove');
    expect(() => morris.apply(s, { from: null, to: 2 }, 'nove')).toThrow();
    s = morris.apply(s, { from: null, to: 2, remove: 8 }, 'nove');
    expect(s.board[8]).toBeNull();
    expect(legal(s).length).toBeGreaterThan(0);
  });
  test('partidas aleatórias terminam', () => {
    for (let seed = 1; seed < 20; seed++) randomPerfectPlayout(morris, 'nove', seed, 20000);
  });
});
