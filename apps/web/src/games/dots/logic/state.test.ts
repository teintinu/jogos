import { describe, expect, test } from 'bun:test';
import { randomPerfectPlayout } from '../../perfect';
import { boxLines, dots } from './state';

describe('pontos e caixinhas', () => {
  test('fechar caixa marca ponto e joga de novo', () => {
    let s = dots.init('3');
    const [a, b, c, d] = boxLines(3, 0, 0) as [number, number, number, number];
    s = dots.apply(s, { line: a }, '3'); // 0
    s = dots.apply(s, { line: b }, '3'); // 1
    s = dots.apply(s, { line: c }, '3'); // 0
    s = dots.apply(s, { line: d }, '3'); // 1 fecha
    expect(s.score).toEqual([0, 1]);
    expect(s.turn).toBe(1);
  });
  test('soma de caixas = n² ao fim', () => {
    for (let seed = 1; seed < 20; seed++) {
      const { state } = randomPerfectPlayout(dots, '5', seed);
      expect(state.score[0] + state.score[1]).toBe(25);
    }
  });
});
