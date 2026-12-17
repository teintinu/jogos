import type { LightsProgress } from '@jogos/shared';

export function lightsOnCount(board: string): number {
  return [...board].filter((c) => c === '1').length;
}

export function lightsStatus(progress: LightsProgress | undefined): string {
  if (!progress) return '—';
  return progress.finished ? 'aceso!' : `${progress.moves} toque(s)`;
}
