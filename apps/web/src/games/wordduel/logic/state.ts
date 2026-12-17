import type { LetterMark, WordGuess } from '@jogos/shared';

/** Estado autoritativo no servidor; aqui só o "teclado" com a melhor marca de cada letra. */
export function keyboardMarks(guesses: WordGuess[]): Record<string, LetterMark> {
  const rank: Record<LetterMark, number> = { absent: 0, present: 1, correct: 2 };
  const out: Record<string, LetterMark> = {};
  for (const g of guesses) {
    g.marks.forEach((m, i) => {
      const ch = g.word[i] as string;
      if (!out[ch] || rank[m] > rank[out[ch] as LetterMark]) out[ch] = m;
    });
  }
  return out;
}

export const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
