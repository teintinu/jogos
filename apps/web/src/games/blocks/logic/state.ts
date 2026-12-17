import type { BlocksProgress, TetrominoKind } from '@jogos/shared';

export function blocksVisibleCells(
  cols: number,
  board: readonly string[],
  cells: ReadonlyArray<[number, number]>,
): Set<number> {
  const filled = new Set<number>();
  board.forEach((row, r) => {
    for (let c = 0; c < cols; c++) if (row[c] === '1') filled.add(r * cols + c);
  });
  for (const [x, y] of cells) filled.add(y * cols + x);
  return filled;
}

export function blocksStatus(progress: BlocksProgress | undefined, target: number): string {
  if (!progress) return '—';
  if (progress.lines >= target) return `${progress.lines}/${target} linhas · meta!`;
  if (progress.toppedOut) return `${progress.lines}/${target} linhas · topou`;
  return `${progress.lines}/${target} linhas`;
}

export const PIECE_COLOR: Record<TetrominoKind, string> = {
  I: 'bg-sky-400',
  O: 'bg-amber-300',
  T: 'bg-purple-400',
  S: 'bg-emerald-400',
  Z: 'bg-rose-400',
  J: 'bg-blue-400',
  L: 'bg-orange-400',
};
