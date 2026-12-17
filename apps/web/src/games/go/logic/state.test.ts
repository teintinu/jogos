import { describe, expect, test } from 'bun:test';
import { randomPerfectPlayout } from '../../perfect';
import { go, KOMI, score } from './state';

describe('go', () => {
  test('captura no canto', () => {
    let s = go.init('9');
    // pretas 1 e 9 capturam branca em 0
    s = go.apply(s, { type: 'place', cell: 1 }, '9');
    s = go.apply(s, { type: 'place', cell: 0 }, '9');
    s = go.apply(s, { type: 'place', cell: 9 }, '9');
    expect(s.board[0]).toBeNull();
    expect(s.captures[0]).toBe(1);
  });
  test('suicídio é proibido', () => {
    let s = go.init('9');
    s = go.apply(s, { type: 'place', cell: 1 }, '9');
    s = go.apply(s, { type: 'pass' }, '9');
    s = go.apply(s, { type: 'place', cell: 9 }, '9');
    expect(() => go.apply(s, { type: 'place', cell: 0 }, '9')).toThrow('Suicídio');
  });
  test('dois passes encerram; tabuleiro vazio → brancas vencem pelo komi', () => {
    let s = go.init('9');
    s = go.apply(s, { type: 'pass' }, '9');
    s = go.apply(s, { type: 'pass' }, '9');
    expect(score(s)).toEqual([0, KOMI]);
    expect(go.result(s, '9')).toEqual({ winner: 1 });
  });
  test('partidas aleatórias 9×9 terminam', () => {
    for (let seed = 1; seed < 5; seed++) randomPerfectPlayout(go, '9', seed, 5000);
  });
});
