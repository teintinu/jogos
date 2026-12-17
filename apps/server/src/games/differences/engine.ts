import {
  type DifferencesAction,
  type DifferencesProgress,
  type DifferencesPuzzle,
  type DifferencesView,
  generateDifferencesPuzzle,
} from '@jogos/shared';
import { asEnum, asInt, asObject, type HiddenGameEngine, rule } from '../types.ts';

export interface DifferencesState {
  players: string[];
  puzzle: DifferencesPuzzle;
  progress: Record<string, DifferencesProgress>;
  winnerId: string | null;
}

const variantConfig = (variant: string) =>
  variant === '8' ? { size: 8, diffs: 8 } : { size: 6, diffs: 5 };

export const differencesEngine: HiddenGameEngine<
  DifferencesState,
  DifferencesAction,
  DifferencesView
> = {
  init(playerIds, variant, rng) {
    const cfg = variantConfig(variant);
    const puzzle = generateDifferencesPuzzle(cfg.size, cfg.diffs, rng);
    const progress: Record<string, DifferencesProgress> = {};
    for (const p of playerIds) progress[p] = { found: [], mistakes: 0, finished: false };
    return { players: [...playerIds], puzzle, progress, winnerId: null };
  },

  parseAction(raw) {
    const o = asObject(raw);
    asEnum(o.type, ['find'] as const, 'type');
    return { type: 'find', cell: asInt(o.cell, 'cell', 0, 10_000) };
  },

  act(s, playerId, action) {
    rule(!s.winnerId, 'A partida já terminou');
    rule(s.players.includes(playerId), 'Jogador fora da partida');
    const prog = s.progress[playerId];
    rule(prog, 'Jogador sem progresso nesta partida');
    rule(!prog.finished, 'Você já encontrou todas as diferenças');
    rule(action.cell < s.puzzle.size * s.puzzle.size, 'Casa fora do tabuleiro');

    if (!s.puzzle.diffs.includes(action.cell) || prog.found.includes(action.cell)) {
      return {
        ...s,
        progress: { ...s.progress, [playerId]: { ...prog, mistakes: prog.mistakes + 1 } },
      };
    }
    const found = [...prog.found, action.cell];
    const finished = found.length === s.puzzle.diffs.length;
    return {
      ...s,
      progress: { ...s.progress, [playerId]: { found, mistakes: prog.mistakes, finished } },
      winnerId: finished ? playerId : s.winnerId,
    };
  },

  view(s, playerId) {
    const { size, left, right, diffs } = s.puzzle;
    return {
      me: playerId,
      players: s.players,
      // As casas diferentes ficam só no servidor: o cliente recebe apenas as imagens.
      puzzle: { size, left, right, total: diffs.length },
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
    const total = s.puzzle.size * s.puzzle.size;
    return Array.from({ length: total }, (_, cell) => ({ type: 'find' as const, cell }));
  },
};
