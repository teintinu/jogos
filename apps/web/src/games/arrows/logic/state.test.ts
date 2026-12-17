import { describe, expect, test } from 'bun:test';
import type { ArrowPuzzle } from '@jogos/shared';
import { arrowByCell, arrowsRemaining, arrowTravel, remainingArrows } from './state';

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

  test('seta livre percorre o caminho até a borda e mais uma casa para sair', () => {
    // seta 1 (1,1) para cima: caminho tem 1 casa (0,1), então sai com 2 casas
    expect(arrowTravel(puzzle, puzzle.arrows[1]!, [])).toEqual({ cells: 2, blocked: false });
  });

  test('seta bloqueada para na casa anterior ao bloqueio', () => {
    // Seta em (0,0) para a direita; bloqueio em (0,2) → o caminho é (0,1),(0,2); para em (0,1)
    const custom: ArrowPuzzle = {
      size: 3,
      arrows: [
        { id: 0, row: 0, col: 0, dir: 'right' },
        { id: 1, row: 0, col: 2, dir: 'down' },
      ],
    };
    expect(arrowTravel(custom, custom.arrows[0]!, [])).toEqual({ cells: 1, blocked: true });
    // encostada: bloqueio na casa seguinte → 0 casas (a UI faz um toque curto)
    const adjacent: ArrowPuzzle = {
      size: 3,
      arrows: [
        { id: 0, row: 0, col: 0, dir: 'right' },
        { id: 1, row: 0, col: 1, dir: 'down' },
      ],
    };
    expect(arrowTravel(adjacent, adjacent.arrows[0]!, [])).toEqual({ cells: 0, blocked: true });
    // depois que o bloqueio sai, o caminho fica livre
    expect(arrowTravel(adjacent, adjacent.arrows[0]!, [1])).toEqual({ cells: 3, blocked: false });
  });
});
