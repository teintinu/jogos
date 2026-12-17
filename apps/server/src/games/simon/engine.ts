import {
  generateSimon,
  SIMON_COLORS,
  type SimonAction,
  type SimonProgress,
  type SimonPuzzle,
  type SimonView,
} from '@jogos/shared';
import { asEnum, asObject, type HiddenGameEngine, rule } from '../types.ts';

export interface SimonState {
  players: string[];
  puzzle: SimonPuzzle;
  progress: Record<string, SimonProgress>;
  winnerId: string | null;
}

export const simonEngine: HiddenGameEngine<SimonState, SimonAction, SimonView> = {
  init(playerIds, variant, rng) {
    const puzzle = generateSimon(variant, rng);
    const progress: Record<string, SimonProgress> = {};
    for (const p of playerIds) progress[p] = { round: 0, input: [], mistakes: 0, finished: false };
    return { players: [...playerIds], puzzle, progress, winnerId: null };
  },

  parseAction(raw) {
    const o = asObject(raw);
    asEnum(o.type, ['press'] as const, 'type');
    return { type: 'press', color: asEnum(o.color, SIMON_COLORS, 'color') };
  },

  act(s, playerId, action) {
    rule(!s.winnerId, 'A partida já terminou');
    rule(s.players.includes(playerId), 'Jogador fora da partida');
    const prog = s.progress[playerId];
    rule(prog, 'Jogador sem progresso nesta partida');
    rule(!prog.finished, 'Você já completou a sequência');

    const expected = s.puzzle.sequence[prog.input.length];
    if (action.color !== expected) {
      return {
        ...s,
        progress: {
          ...s.progress,
          [playerId]: { ...prog, input: [], mistakes: prog.mistakes + 1 },
        },
      };
    }
    const input = [...prog.input, action.color];
    if (input.length < prog.round + 1) {
      return { ...s, progress: { ...s.progress, [playerId]: { ...prog, input } } };
    }
    const round = prog.round + 1;
    const finished = round >= s.puzzle.totalRounds;
    return {
      ...s,
      progress: {
        ...s.progress,
        [playerId]: { round, input: [], mistakes: prog.mistakes, finished },
      },
      winnerId: finished ? playerId : s.winnerId,
    };
  },

  view(s, playerId) {
    return {
      me: playerId,
      players: s.players,
      puzzle: s.puzzle,
      progress: s.progress,
      winnerId: s.winnerId,
    };
  },

  activePlayers(s) {
    if (s.winnerId) return [];
    return s.players.filter((p) => !s.progress[p]?.finished);
  },

  result(s) {
    return s.winnerId ? { winners: [s.winnerId] } : undefined;
  },

  legalActions(s, playerId) {
    const prog = s.progress[playerId];
    if (s.winnerId || !prog || prog.finished) return [];
    const color = s.puzzle.sequence[prog.input.length];
    return color ? [{ type: 'press' as const, color }] : [];
  },
};
