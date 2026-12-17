import { describe, expect, test } from 'bun:test';
import { randomPerfectPlayout } from '../../perfect';
import { connect4 } from './state';

describe('lig 4', () => {
  test('vitória vertical', () => {
    let s = connect4.init('classic');
    for (const col of [0, 1, 0, 1, 0, 1, 0]) s = connect4.apply(s, { col }, 'classic');
    expect(connect4.result(s, 'classic')).toEqual({ winner: 0 });
    expect(s.line).toHaveLength(4);
  });
  test('coluna cheia é rejeitada', () => {
    let s = connect4.init('classic');
    for (let i = 0; i < 6; i++) s = connect4.apply(s, { col: 3 }, 'classic');
    expect(() => connect4.apply(s, { col: 3 }, 'classic')).toThrow('Coluna cheia');
  });
  test('partidas aleatórias terminam', () => {
    for (let seed = 1; seed < 30; seed++) {
      expect(
        randomPerfectPlayout(connect4, seed % 2 ? 'classic' : 'large', seed).state,
      ).toBeTruthy();
    }
  });
});
