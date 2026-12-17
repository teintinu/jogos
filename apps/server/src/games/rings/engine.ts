import {
  generateRings,
  type RingsAction,
  type RingsProgress,
  type RingsPuzzle,
  type RingsView,
} from '@jogos/shared';
import { asEnum, asInt, asObject, type HiddenGameEngine, rule } from '../types.ts';

export interface RingsState {
  players: string[];
  puzzle: RingsPuzzle;
  progress: Record<string, RingsProgress>;
  winnerId: string | null;
}

export const ringsEngine: HiddenGameEngine<RingsState, RingsAction, RingsView> = {
  init(playerIds, variant, rng) {
    const puzzle = generateRings(variant, rng);
    const progress: Record<string, RingsProgress> = {};
    for (const p of playerIds) progress[p] = { next: 1, mistakes: 0, finished: false };
    return { players: [...playerIds], puzzle, progress, winnerId: null };
  },

  parseAction(raw) {
    const o = asObject(raw);
    asEnum(o.type, ['pick'] as const, 'type');
    return { type: 'pick', value: asInt(o.value, 'value', 1, 10_000) };
  },

  act(s, playerId, action, rng) {
    // O engine é puro, mas o RNG é recebido pela assinatura do contrato; não há sorteio aqui.
    void rng;
    rule(!s.winnerId, 'A partida já terminou');
    rule(s.players.includes(playerId), 'Jogador fora da partida');
    const prog = s.progress[playerId];
    rule(prog, 'Jogador sem progresso nesta partida');
    rule(!prog.finished, 'Você já terminou o puzzle');
    rule(action.value <= s.puzzle.count, 'Número fora do tabuleiro');

    // Clique errado não é jogada ilegal: registra o erro para o placar e mantém a sequência.
    if (action.value !== prog.next) {
      return {
        ...s,
        progress: { ...s.progress, [playerId]: { ...prog, mistakes: prog.mistakes + 1 } },
      };
    }

    const next = prog.next + 1;
    const finished = next > s.puzzle.count;
    return {
      ...s,
      progress: {
        ...s.progress,
        [playerId]: { next, mistakes: prog.mistakes, finished },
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
    return [{ type: 'pick' as const, value: prog.next }];
  },
};
