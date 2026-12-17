import type { SimonColor, SimonPuzzle } from '@jogos/shared';

/** Cores que a rodada atual (0 = primeira) exibe: os primeiros round+1 itens. */
export function sequenceForRound(puzzle: SimonPuzzle, round: number): SimonColor[] {
  return puzzle.sequence.slice(0, Math.max(0, round + 1));
}

export function simonStatus(
  round: number,
  inputLength: number,
  totalRounds: number,
  finished: boolean,
  playing: boolean,
): string {
  if (finished) return 'terminou!';
  if (playing) return 'observe a sequência…';
  return `rodada ${Math.min(round + 1, totalRounds)}/${totalRounds} · ${inputLength}/${round + 1} cor(es)`;
}
