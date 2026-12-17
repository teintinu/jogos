import { describe, expect, test } from 'bun:test';
import type { ArrowPuzzle } from '@jogos/shared';
import { arrowByCell, arrowsRemaining, remainingArrows } from './state';

const puzzle: ArrowPuzzle = {
  size: 3,
  arrows: [
    { id: 0, row: 0, col: 0, dir: 'right' },
    { id: 1, row: 1, col: 1, dir: 'up' },
    { id: 2, row: 2, col: 2, dir: 'down' },
  ],
};

describe('setas — helpers de renderização', () => {
  test('remove só as setas informadas', () => {
    expect(remainingArrows(puzzle, [1]).map((a) => a.id)).toEqual([0, 2]);
    expect(arrowsRemaining(puzzle, [1])).toBe(2);
    expect(arrowsRemaining(puzzle, [1, 1, 2])).toBe(1);
  });

  test('mapa por casa ignora setas removidas', () => {
    const map = arrowByCell(puzzle, [0]);
    expect(map.get(0)).toBeUndefined();
    expect(map.get(4)?.id).toBe(1);
    expect(map.get(8)?.id).toBe(2);
    expect(map.size).toBe(2);
  });
});
