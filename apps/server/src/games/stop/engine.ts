import { STOP_CATEGORIES, type StopAction, type StopView } from '@jogos/shared';
import {
  asEnum,
  asInt,
  asObject,
  asString,
  GameRuleError,
  type HiddenGameEngine,
  rule,
  shuffle,
} from '../types.ts';
import { normalize } from '../wordduel/engine.ts';

export const STOP_LETTERS = 'ABCDEFGIJLMNOPRSTUV'.split('');
export const CATEGORIES = STOP_CATEGORIES.slice(0, 6);

export interface StopState {
  players: string[];
  letters: string[];
  round: number;
  phase: 'answering' | 'review' | 'over';
  answers: Record<string, string[]>;
  /** flags[revisor] = lista de "jogador:categoria" marcadas como inválidas */
  flags: Record<string, string[]>;
  reviewed: Record<string, boolean>;
  score: Record<string, number>;
  lastRound: StopView['lastRound'];
}

/** Pontua a rodada: única = 10, repetida = 5, vazia/inválida = 0. */
export function scoreRound(s: StopState): Record<string, number[]> {
  const letter = (s.letters[s.round] as string).toLowerCase();
  const points: Record<string, number[]> = {};
  const valid = (p: string, c: number): string | null => {
    const raw = s.answers[p]?.[c] ?? '';
    const n = normalize(raw);
    if (n.length < 2 || !n.startsWith(letter)) return null;
    const reviewers = s.players.filter((r) => r !== p);
    const votes = reviewers.filter((r) => s.flags[r]?.includes(`${p}:${c}`)).length;
    if (reviewers.length && votes > reviewers.length / 2) return null;
    return n;
  };
  for (const p of s.players) points[p] = [];
  CATEGORIES.forEach((_, c) => {
    const norm = Object.fromEntries(s.players.map((p) => [p, valid(p, c)]));
    for (const p of s.players) {
      const mine = norm[p];
      if (!mine) points[p]?.push(0);
      else {
        const dup = s.players.some((o) => o !== p && norm[o] === mine);
        points[p]?.push(dup ? 5 : 10);
      }
    }
  });
  return points;
}

function finishReview(s: StopState): StopState {
  const points = scoreRound(s);
  const score = { ...s.score };
  for (const p of s.players) score[p] = (score[p] ?? 0) + (points[p] ?? []).reduce((a, b) => a + b, 0);
  const round = s.round + 1;
  const over = round >= s.letters.length;
  const none = Object.fromEntries(s.players.map((p) => [p, false]));
  return {
    ...s,
    score,
    lastRound: { letter: s.letters[s.round] as string, points, answers: s.answers },
    round: over ? s.round : round,
    phase: over ? 'over' : 'answering',
    answers: over ? s.answers : {},
    flags: {},
    reviewed: none,
  };
}

function submit(s: StopState, p: string, answers: string[]): StopState {
  rule(s.phase === 'answering', 'Não é hora de responder');
  rule(!s.answers[p], 'Você já enviou suas respostas');
  const clean = CATEGORIES.map((_, i) => (answers[i] ?? '').trim().slice(0, 40));
  const all = { ...s.answers, [p]: clean };
  const everyone = s.players.every((pl) => all[pl]);
  return { ...s, answers: all, phase: everyone ? 'review' : 'answering' };
}

function review(s: StopState, p: string, invalid: { player: string; category: number }[]): StopState {
  rule(s.phase === 'review', 'Não é hora de revisar');
  rule(!s.reviewed[p], 'Você já revisou');
  const flags = invalid
    .filter((f) => f.player !== p && s.players.includes(f.player) && f.category < CATEGORIES.length)
    .map((f) => `${f.player}:${f.category}`);
  const next = { ...s, flags: { ...s.flags, [p]: flags }, reviewed: { ...s.reviewed, [p]: true } };
  return s.players.every((pl) => next.reviewed[pl]) ? finishReview(next) : next;
}

export const stopEngine: HiddenGameEngine<StopState, StopAction, StopView> = {
  init(playerIds, variant, rng) {
    const rounds = variant === '5' ? 5 : 3;
    return {
      players: [...playerIds],
      letters: shuffle(STOP_LETTERS, rng).slice(0, rounds),
      round: 0,
      phase: 'answering',
      answers: {},
      flags: {},
      reviewed: Object.fromEntries(playerIds.map((p) => [p, false])),
      score: Object.fromEntries(playerIds.map((p) => [p, 0])),
      lastRound: null,
    };
  },

  parseAction(raw) {
    const o = asObject(raw);
    const type = asEnum(o.type, ['submit', 'review'] as const, 'type');
    if (type === 'submit') {
      if (!Array.isArray(o.answers) || o.answers.length > CATEGORIES.length)
        throw new GameRuleError('answers inválido');
      return { type, answers: o.answers.map((x, i) => asString(x ?? '', `answers[${i}]`, 40)) };
    }
    if (!Array.isArray(o.invalid) || o.invalid.length > 200) throw new GameRuleError('invalid inválido');
    return {
      type,
      invalid: o.invalid.map((x) => {
        const f = asObject(x);
        return { player: asString(f.player, 'player', 64), category: asInt(f.category, 'category', 0, 20) };
      }),
    };
  },

  act(s, p, a) {
    rule(s.players.includes(p), 'Jogador fora da partida');
    rule(s.phase !== 'over', 'Partida encerrada');
    return a.type === 'submit' ? submit(s, p, a.answers) : review(s, p, a.invalid);
  },

  view(s, p) {
    const showAll = s.phase !== 'answering';
    return {
      me: p,
      phase: s.phase,
      round: s.round + 1,
      totalRounds: s.letters.length,
      letter: s.letters[s.round] as string,
      categories: [...CATEGORIES],
      submitted: Object.fromEntries(s.players.map((pl) => [pl, !!s.answers[pl]])),
      reviewed: s.reviewed,
      answers: showAll ? s.answers : null,
      myAnswers: s.answers[p] ?? null,
      lastRound: s.lastRound,
      score: s.score,
    };
  },

  activePlayers(s) {
    if (s.phase === 'answering') return s.players.filter((p) => !s.answers[p]);
    if (s.phase === 'review') return s.players.filter((p) => !s.reviewed[p]);
    return [];
  },

  result(s) {
    if (s.phase !== 'over') return undefined;
    const top = Math.max(...s.players.map((p) => s.score[p] ?? 0));
    const winners = s.players.filter((p) => (s.score[p] ?? 0) === top);
    return { winners: winners.length === s.players.length ? [] : winners };
  },

  legalActions(s, p, rng) {
    if (s.phase === 'answering' && !s.answers[p]) {
      const l = (s.letters[s.round] as string).toLowerCase();
      return [
        { type: 'submit', answers: CATEGORIES.map(() => (rng() < 0.7 ? `${l}${rng() < 0.5 ? 'aa' : 'bb'}` : '')) },
      ];
    }
    if (s.phase === 'review' && !s.reviewed[p]) return [{ type: 'review', invalid: [] }];
    return [];
  },

  onTimeout(s, playerIds, rng) {
    let next = s;
    for (const p of playerIds) {
      if (next.phase === 'answering' && !next.answers[p]) next = stopEngine.act(next, p, { type: 'submit', answers: [] }, rng);
      else if (next.phase === 'review' && !next.reviewed[p])
        next = stopEngine.act(next, p, { type: 'review', invalid: [] }, rng);
    }
    return next;
  },
};
