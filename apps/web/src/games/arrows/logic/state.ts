import type { ArrowPiece, ArrowPuzzle } from '@jogos/shared';

/** Setas que ainda estão no tabuleiro (fora da lista de removidas). */
export function remainingArrows(puzzle: ArrowPuzzle, removed: readonly number[]): ArrowPiece[] {
  const gone = new Set(removed);
  return puzzle.arrows.filter((a) => !gone.has(a.id));
}

/** Mapa casa (row * size + col) → seta ainda presente. */
export function arrowByCell(
  puzzle: ArrowPuzzle,
  removed: readonly number[],
): Map<number, ArrowPiece> {
  const map = new Map<number, ArrowPiece>();
  for (const a of remainingArrows(puzzle, removed)) map.set(a.row * puzzle.size + a.col, a);
  return map;
}

export function arrowsRemaining(puzzle: ArrowPuzzle, removed: readonly number[]): number {
  return puzzle.arrows.length - new Set(removed).size;
}
