import {
  type ArrowAction,
  type ArrowProgress,
  type ArrowPuzzle,
  type ArrowView,
  arrowCanExit,
  generateArrowPuzzle,
} from '@jogos/shared';
import { asEnum, asInt, asObject, type HiddenGameEngine, rule } from '../types.ts';

export interface ArrowsState {
  players: string[];
  puzzle: ArrowPuzzle;
  progress: Record<string, ArrowProgress>;
  winnerId: string | null;
}

const DESAFIO = { size: 7, count: 20 };
const CLASSICO = { size: 5, count: 12 };

export const arrowsEngine: HiddenGameEngine<ArrowsState, ArrowAction, ArrowView> = {
  init(playerIds, variant, rng) {
    const cfg = variant === 'desafio' ? DESAFIO : CLASSICO;
    const puzzle = generateArrowPuzzle(cfg.size, cfg.count, rng);
    const progress: Record<string, ArrowProgress> = {};
    for (const p of playerIds) progress[p] = { removed: [], finished: false };
    return { players: [...playerIds], puzzle, progress, winnerId: null };
  },

  parseAction(raw) {
    const o = asObject(raw);
    asEnum(o.type, ['tap'] as const, 'type');
    return { type: 'tap', arrow: asInt(o.arrow, 'arrow', 0, 10_000) };
  },

  act(s, playerId, action) {
    rule(!s.winnerId, 'A partida já terminou');
    rule(s.players.includes(playerId), 'Jogador fora da partida');
    const prog = s.progress[playerId];
    rule(prog, 'Jogador sem progresso nesta partida');
    rule(!prog.finished, 'Você já terminou o puzzle');
    const arrow = s.puzzle.arrows.find((a) => a.id === action.arrow);
    rule(arrow, 'Seta inválida');
    rule(!prog.removed.includes(action.arrow), 'Essa seta já saiu do tabuleiro');
    rule(
      arrowCanExit(s.puzzle, action.arrow, prog.removed),
      'Outra seta está no caminho — encontre uma que possa sair',
    );

    const removed = [...prog.removed, action.arrow];
    const finished = removed.length === s.puzzle.arrows.length;
    return {
      ...s,
      progress: { ...s.progress, [playerId]: { removed, finished } },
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
    return s.puzzle.arrows
      .filter((a) => !prog.removed.includes(a.id) && arrowCanExit(s.puzzle, a.id, prog.removed))
      .map((a) => ({ type: 'tap' as const, arrow: a.id }));
  },
};
