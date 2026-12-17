import {
  type JugsAction,
  type JugsProgress,
  type JugsPuzzle,
  type JugsView,
  jugApply,
  jugSolutionAction,
  jugSolved,
  jugsPreset,
  minJugMoves,
} from '@jogos/shared';
import { asEnum, asInt, asObject, type HiddenGameEngine, rule } from '../types.ts';

export interface JugsState {
  players: string[];
  puzzle: JugsPuzzle;
  progress: Record<string, JugsProgress>;
  winnerId: string | null;
}

const OPS = ['fill', 'empty', 'pour'] as const;
const ALL_ACTIONS: JugsAction[] = [
  { type: 'fill', jug: 0 },
  { type: 'fill', jug: 1 },
  { type: 'empty', jug: 0 },
  { type: 'empty', jug: 1 },
  { type: 'pour', jug: 0 },
  { type: 'pour', jug: 1 },
];

export const jugsEngine: HiddenGameEngine<JugsState, JugsAction, JugsView> = {
  init(playerIds, variant) {
    const preset = jugsPreset(variant);
    const puzzle: JugsPuzzle = {
      caps: preset.caps,
      target: preset.target,
      minMoves: minJugMoves(preset.caps, preset.target),
    };
    const progress: Record<string, JugsProgress> = {};
    for (const p of playerIds) progress[p] = { amounts: [0, 0], moves: 0, finished: false };
    return { players: [...playerIds], puzzle, progress, winnerId: null };
  },

  parseAction(raw) {
    const o = asObject(raw);
    const type = asEnum(o.type, OPS, 'type');
    const jug = asInt(o.jug, 'jug', 0, 1) as 0 | 1;
    return { type, jug };
  },

  act(s, playerId, action) {
    rule(!s.winnerId, 'A partida já terminou');
    rule(s.players.includes(playerId), 'Jogador fora da partida');
    const prog = s.progress[playerId];
    rule(prog, 'Jogador sem progresso nesta partida');
    rule(!prog.finished, 'Você já atingiu o alvo');
    const amounts = jugApply(s.puzzle.caps, prog.amounts, action);
    const finished = jugSolved(amounts, s.puzzle.target);
    return {
      ...s,
      progress: { ...s.progress, [playerId]: { amounts, moves: prog.moves + 1, finished } },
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
    // Amostra representativa: a próxima ação de um caminho mínimo até o alvo.
    const hint = jugSolutionAction(s.puzzle.caps, prog.amounts, s.puzzle.target);
    if (hint) return [hint];
    return ALL_ACTIONS.filter((action) => {
      const [a, b] = jugApply(s.puzzle.caps, prog.amounts, action);
      return a !== prog.amounts[0] || b !== prog.amounts[1];
    });
  },
};
