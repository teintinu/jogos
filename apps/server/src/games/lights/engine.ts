import {
  generateLightsPuzzle,
  type LightsAction,
  type LightsProgress,
  type LightsPuzzle,
  type LightsView,
  lightsSolved,
  lightsToggleBoard,
  solveLights,
} from '@jogos/shared';
import { asEnum, asInt, asObject, type HiddenGameEngine, rule } from '../types.ts';

export interface LightsState {
  players: string[];
  puzzle: LightsPuzzle;
  progress: Record<string, LightsProgress>;
  winnerId: string | null;
}

const variantConfig = (variant: string) =>
  variant === '7' ? { size: 7, scramble: 14 } : { size: 5, scramble: 8 };

export const lightsEngine: HiddenGameEngine<LightsState, LightsAction, LightsView> = {
  init(playerIds, variant, rng) {
    const cfg = variantConfig(variant);
    const puzzle = generateLightsPuzzle(cfg.size, cfg.scramble, rng);
    const progress: Record<string, LightsProgress> = {};
    for (const p of playerIds) progress[p] = { board: puzzle.initial, moves: 0, finished: false };
    return { players: [...playerIds], puzzle, progress, winnerId: null };
  },

  parseAction(raw) {
    const o = asObject(raw);
    asEnum(o.type, ['toggle'] as const, 'type');
    return { type: 'toggle', cell: asInt(o.cell, 'cell', 0, 10_000) };
  },

  act(s, playerId, action) {
    rule(!s.winnerId, 'A partida já terminou');
    rule(s.players.includes(playerId), 'Jogador fora da partida');
    const prog = s.progress[playerId];
    rule(prog, 'Jogador sem progresso nesta partida');
    rule(!prog.finished, 'Você já acendeu tudo');
    rule(action.cell < s.puzzle.size * s.puzzle.size, 'Casa fora do tabuleiro');
    const board = lightsToggleBoard(s.puzzle.size, prog.board, action.cell);
    const finished = lightsSolved(board);
    return {
      ...s,
      progress: { ...s.progress, [playerId]: { board, moves: prog.moves + 1, finished } },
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
    const solution = solveLights(s.puzzle.size, prog.board);
    return solution.map((cell) => ({ type: 'toggle' as const, cell }));
  },
};
