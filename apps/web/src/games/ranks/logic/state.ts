import type { RankCode } from '@jogos/shared';

/** Estado autoritativo no servidor (patentes ocultas). */
export const RANK_ICON: Record<RankCode, string> = {
  F: '🚩',
  B: '💣',
  '1': '🕵',
  '2': '2',
  '3': '⛏',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '10': '★',
};

/** Casas de setup do assento na ordem do layout (centro → fundo, esquerda → direita). */
export function setupSquares(seat: 0 | 1): number[] {
  const rows = seat === 0 ? [5, 6, 7] : [2, 1, 0];
  return rows.flatMap((r) => Array.from({ length: 8 }, (_, c) => r * 8 + c));
}
