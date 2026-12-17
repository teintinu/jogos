import { describe, expect, test } from 'bun:test';
import { randomPerfectPlayout } from '../../perfect';
import { count, reversi } from './state';

describe('reversi', () => {
  test('abertura tem 4 jogadas legais e vira peça', () => {
    const s = reversi.init('classic');
    expect(reversi.legalMoves(s, 'classic')).toHaveLength(4);
    const n = reversi.apply(s, { cell: 19 }, 'classic');
    expect(count(n.board)).toEqual([4, 1]);
  });
  test('partidas aleatórias terminam', () => {
    for (let seed = 1; seed < 20; seed++) {
      const { state } = randomPerfectPlayout(reversi, 'classic', seed);
      expect(state.over).toBe(true);
    }
  });
});
