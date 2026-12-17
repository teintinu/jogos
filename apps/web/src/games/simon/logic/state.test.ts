import { describe, expect, test } from 'bun:test';
import type { SimonPuzzle } from '@jogos/shared';
import { sequenceForRound, simonStatus } from './state';

const puzzle: SimonPuzzle = { totalRounds: 4, sequence: ['red', 'blue', 'green', 'yellow'] };

describe('sequência de cores — helpers', () => {
  test('a rodada cresce um item por vez', () => {
    expect(sequenceForRound(puzzle, 0)).toEqual(['red']);
    expect(sequenceForRound(puzzle, 1)).toEqual(['red', 'blue']);
    expect(sequenceForRound(puzzle, 3)).toEqual(['red', 'blue', 'green', 'yellow']);
    expect(sequenceForRound(puzzle, 99).length).toBe(4);
  });
  test('status cobre observação, digitação e fim', () => {
    expect(simonStatus(0, 0, 6, false, true)).toBe('observe a sequência…');
    expect(simonStatus(1, 1, 6, false, false)).toBe('rodada 2/6 · 1/2 cor(es)');
    expect(simonStatus(5, 0, 6, true, false)).toBe('terminou!');
  });
});
