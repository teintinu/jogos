import {
  generateMirrorPuzzle,
  MIRROR_PALETTE,
  type MirrorAction,
  type MirrorPuzzle,
  type MirrorView,
  mirrorHintSwap,
  mirrorSolved,
} from '@jogos/shared';
import { asEnum, asInt, asObject, type HiddenGameEngine, rule } from '../types.ts';

export interface MirrorState {
  players: string[];
  puzzle: MirrorPuzzle;
  current: string[];
  ping: number | null;
  solved: boolean;
}

const variantSize = (variant: string) => (variant === '5' ? 5 : 4);

export const mirrorEngine: HiddenGameEngine<MirrorState, MirrorAction, MirrorView> = {
  init(playerIds, variant, rng) {
    const puzzle = generateMirrorPuzzle(variantSize(variant), rng);
    return {
      players: [...playerIds],
      puzzle,
      current: [...puzzle.initial],
      ping: null,
      solved: false,
    };
  },

  parseAction(raw) {
    const o = asObject(raw);
    const type = asEnum(o.type, ['swap', 'ping'] as const, 'type');
    if (type === 'ping') return { type, cell: asInt(o.cell, 'cell', 0, 10_000) };
    return {
      type,
      a: asInt(o.a, 'a', 0, 10_000),
      b: asInt(o.b, 'b', 0, 10_000),
    };
  },

  act(s, playerId, action) {
    rule(!s.solved, 'O espelho já foi reconstruído');
    rule(s.players.includes(playerId), 'Jogador fora da partida');
    const guide = s.players[0] as string;
    const builder = s.players.length > 1 ? (s.players[1] as string) : guide;
    const total = s.puzzle.size * s.puzzle.size;

    if (action.type === 'ping') {
      rule(playerId === guide, 'Só o guia pode destacar uma casa');
      rule(action.cell < total, 'Casa fora do tabuleiro');
      return { ...s, ping: action.cell };
    }

    rule(playerId === builder, 'Só o montador pode trocar as peças');
    rule(action.a !== action.b, 'Escolha duas casas diferentes');
    rule(action.a < total && action.b < total, 'Casa fora do tabuleiro');
    const next = [...s.current];
    next[action.a] = s.current[action.b] as string;
    next[action.b] = s.current[action.a] as string;
    const solved = mirrorSolved(next, s.puzzle.target);
    return { ...s, current: next, ping: solved ? null : s.ping, solved };
  },

  view(s, playerId) {
    const guide = s.players[0] as string;
    const builder = s.players.length > 1 ? (s.players[1] as string) : guide;
    const seesTarget = playerId === guide || s.players.length === 1;
    return {
      me: playerId,
      players: s.players,
      size: s.puzzle.size,
      palette: MIRROR_PALETTE,
      current: s.current,
      target: seesTarget ? s.puzzle.target : null,
      ping: s.ping,
      solved: s.solved,
      guide,
      builder,
    };
  },

  activePlayers(s) {
    if (s.solved) return [];
    return [...s.players];
  },

  result(s) {
    return s.solved ? { winners: s.players } : undefined;
  },

  legalActions(s, playerId) {
    if (s.solved || !s.players.includes(playerId)) return [];
    const guide = s.players[0] as string;
    const builder = s.players.length > 1 ? (s.players[1] as string) : guide;
    if (s.players.length > 1 && playerId === guide) {
      return [
        {
          type: 'ping' as const,
          cell: Math.min(s.ping === 0 ? 1 : 0, s.puzzle.size * s.puzzle.size - 1),
        },
      ];
    }
    if (playerId === builder) {
      const hint = mirrorHintSwap(s.current, s.puzzle.target);
      return hint ? [{ type: 'swap' as const, a: hint.a, b: hint.b }] : [];
    }
    return [];
  },
};
