import {
  type LetterMark,
  MAX_GUESSES,
  WORD_LEN,
  type WordAction,
  type WordDuelView,
  type WordGuess,
} from '@jogos/shared';
import { asEnum, asObject, asString, type HiddenGameEngine, pick, rule, shuffle } from '../types.ts';
import { WORDS } from './words.ts';

export interface WordDuelState {
  players: string[];
  words: string[];
  round: number;
  guesses: Record<string, WordGuess[]>;
  done: Record<string, boolean>;
  solved: Record<string, boolean>;
  score: Record<string, number>;
  over: boolean;
}

/** Remove acentos/ç, deixa minúsculas a–z. */
export function normalize(word: string): string {
  return word
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

/** Marcação estilo "verde/amarelo/cinza" com tratamento correto de letras repetidas. */
export function markGuess(guess: string, secret: string): LetterMark[] {
  const marks: LetterMark[] = Array(guess.length).fill('absent');
  const remaining: Record<string, number> = {};
  for (let i = 0; i < secret.length; i++) {
    if (guess[i] === secret[i]) marks[i] = 'correct';
    else remaining[secret[i] as string] = (remaining[secret[i] as string] ?? 0) + 1;
  }
  for (let i = 0; i < guess.length; i++) {
    const ch = guess[i] as string;
    if (marks[i] === 'correct') continue;
    if ((remaining[ch] ?? 0) > 0) {
      marks[i] = 'present';
      remaining[ch] = (remaining[ch] ?? 0) - 1;
    }
  }
  return marks;
}

function endRound(s: WordDuelState): WordDuelState {
  const solvers = s.players.filter((p) => s.solved[p]);
  const score = { ...s.score };
  if (solvers.length) {
    const best = Math.min(...solvers.map((p) => s.guesses[p]?.length ?? MAX_GUESSES));
    for (const p of solvers) if ((s.guesses[p]?.length ?? 0) === best) score[p] = (score[p] ?? 0) + 1;
  }
  const round = s.round + 1;
  const fresh = Object.fromEntries(s.players.map((p) => [p, false]));
  return {
    ...s,
    score,
    round,
    over: round >= s.words.length,
    guesses: round >= s.words.length ? s.guesses : Object.fromEntries(s.players.map((p) => [p, []])),
    done: round >= s.words.length ? s.done : fresh,
    solved: round >= s.words.length ? s.solved : { ...fresh },
  };
}

export const wordDuelEngine: HiddenGameEngine<WordDuelState, WordAction, WordDuelView> = {
  init(playerIds, variant, rng) {
    const rounds = variant === '3' ? 3 : 1;
    const none = Object.fromEntries(playerIds.map((p) => [p, false]));
    return {
      players: [...playerIds],
      words: shuffle(WORDS, rng).slice(0, rounds),
      round: 0,
      guesses: Object.fromEntries(playerIds.map((p) => [p, []])),
      done: { ...none },
      solved: { ...none },
      score: Object.fromEntries(playerIds.map((p) => [p, 0])),
      over: false,
    };
  },

  parseAction(raw) {
    const o = asObject(raw);
    asEnum(o.type, ['guess'] as const, 'type');
    return { type: 'guess', word: asString(o.word, 'word', 20) };
  },

  act(s, p, a) {
    rule(!s.over, 'Partida encerrada');
    rule(s.players.includes(p), 'Jogador fora da partida');
    rule(!s.done[p], 'Você já terminou esta rodada');
    const word = normalize(a.word);
    rule(word.length === WORD_LEN, `A palavra deve ter ${WORD_LEN} letras`);
    const secret = s.words[s.round] as string;
    const marks = markGuess(word, secret);
    const mine = [...(s.guesses[p] ?? []), { word, marks }];
    const solved = word === secret;
    const next: WordDuelState = {
      ...s,
      guesses: { ...s.guesses, [p]: mine },
      solved: { ...s.solved, [p]: solved },
      done: { ...s.done, [p]: solved || mine.length >= MAX_GUESSES },
    };
    return next.players.every((pl) => next.done[pl]) ? endRound(next) : next;
  },

  view(s, p) {
    const othersMarks: Record<string, LetterMark[][]> = {};
    for (const o of s.players) if (o !== p) othersMarks[o] = (s.guesses[o] ?? []).map((g) => g.marks);
    return {
      me: p,
      round: Math.min(s.round, s.words.length - 1) + 1,
      totalRounds: s.words.length,
      myGuesses: s.guesses[p] ?? [],
      othersMarks,
      done: s.done,
      solved: s.solved,
      score: s.score,
      revealed: s.words.slice(0, s.round),
      over: s.over,
    };
  },

  activePlayers: (s) => (s.over ? [] : s.players.filter((p) => !s.done[p])),

  result(s) {
    if (!s.over) return undefined;
    const top = Math.max(...s.players.map((p) => s.score[p] ?? 0));
    const winners = s.players.filter((p) => (s.score[p] ?? 0) === top);
    return { winners: winners.length === s.players.length ? [] : winners };
  },

  legalActions: (s, p, rng) =>
    s.over || s.done[p] ? [] : [{ type: 'guess', word: pick(WORDS, rng) }],

  onTimeout(s, playerIds) {
    const done = { ...s.done };
    for (const p of playerIds) done[p] = true;
    const next = { ...s, done };
    return next.players.every((pl) => next.done[pl]) ? endRound(next) : next;
  },
};
