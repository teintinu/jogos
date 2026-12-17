import type { ArrowPiece, ArrowPuzzle } from '@jogos/shared';
import { arrowPath } from '@jogos/shared';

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

export interface ArrowTravel {
  /** Casas que a seta percorre na animação (até encostar no bloqueio ou sair do tabuleiro). */
  cells: number;
  blocked: boolean;
}

/**
 * Calcula a animação do toque:
 *  - livre: caminho até a borda + 1 casa (sai de vez);
 *  - bloqueada: casas até a primeira seta no caminho (0 = já está encostada, só dá um toque).
 */
export function arrowTravel(
  puzzle: ArrowPuzzle,
  arrow: ArrowPiece,
  removed: readonly number[],
): ArrowTravel {
  const gone = new Set(removed);
  const blockers = new Set<number>();
  for (const other of puzzle.arrows) {
    if (!gone.has(other.id)) blockers.add(other.row * puzzle.size + other.col);
  }
  const path = arrowPath(puzzle, arrow);
  const hit = path.findIndex((cell) => blockers.has(cell));
  if (hit === -1) return { cells: path.length + 1, blocked: false };
  return { cells: hit, blocked: true };
}
