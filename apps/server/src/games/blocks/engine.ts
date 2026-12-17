import {
  type BlocksAction,
  type BlocksPieceState,
  type BlocksProgress,
  type BlocksPuzzle,
  type BlocksView,
  blocksCanPlace,
  blocksMerge,
  blocksSpawnX,
  generateBlocksPuzzle,
} from '@jogos/shared';
import { asEnum, asInt, asObject, type HiddenGameEngine, rule } from '../types.ts';

export interface BlocksState {
  players: string[];
  puzzle: BlocksPuzzle;
  progress: Record<string, BlocksProgress>;
  winnerId: string | null;
  ended: boolean;
}

function spawnPiece(puzzle: BlocksPuzzle, index: number): BlocksPieceState | null {
  const kind = puzzle.queue[index];
  if (!kind) return null;
  return { index, kind, rot: 0, x: blocksSpawnX(puzzle.cols, kind), y: 0 };
}

const emptyBoard = (puzzle: BlocksPuzzle) =>
  Array.from({ length: puzzle.rows }, () => '0'.repeat(puzzle.cols));

export const blocksEngine: HiddenGameEngine<BlocksState, BlocksAction, BlocksView> = {
  init(playerIds, variant, rng) {
    const puzzle = generateBlocksPuzzle(variant, rng);
    const progress: Record<string, BlocksProgress> = {};
    for (const p of playerIds) {
      progress[p] = {
        board: emptyBoard(puzzle),
        piece: spawnPiece(puzzle, 0),
        lines: 0,
        toppedOut: false,
        finished: false,
      };
    }
    return { players: [...playerIds], puzzle, progress, winnerId: null, ended: false };
  },

  parseAction(raw) {
    const o = asObject(raw);
    const type = asEnum(o.type, ['move', 'rotate', 'drop'] as const, 'type');
    if (type === 'move') {
      const dx = asInt(o.dx, 'dx', -1, 1) as -1 | 0 | 1;
      rule(dx !== 0, 'dx inválido');
      return { type: 'move', dx: dx as -1 | 1 };
    }
    return { type };
  },

  act(s, playerId, action) {
    rule(!s.winnerId && !s.ended, 'A partida já terminou');
    rule(s.players.includes(playerId), 'Jogador fora da partida');
    const prog = s.progress[playerId];
    rule(prog, 'Jogador sem progresso nesta partida');
    rule(!prog.finished && !prog.toppedOut, 'Você não está mais jogando');
    const piece = prog.piece;
    rule(piece, 'Sem peça ativa');
    const { cols, rows } = s.puzzle;

    if (action.type === 'move') {
      const x = piece.x + action.dx;
      rule(
        blocksCanPlace(prog.board, cols, rows, piece.kind, piece.rot, x, piece.y),
        'Parede ou bloco no caminho',
      );
      return { ...s, progress: { ...s.progress, [playerId]: { ...prog, piece: { ...piece, x } } } };
    }

    if (action.type === 'rotate') {
      const rot = (piece.rot + 1) % 4;
      for (const kick of [0, -1, 1, -2, 2]) {
        const x = piece.x + kick;
        if (blocksCanPlace(prog.board, cols, rows, piece.kind, rot, x, piece.y)) {
          return {
            ...s,
            progress: { ...s.progress, [playerId]: { ...prog, piece: { ...piece, rot, x } } },
          };
        }
      }
      rule(false, 'Não cabe girar aqui');
      return s;
    }

    // drop
    let y = piece.y;
    while (blocksCanPlace(prog.board, cols, rows, piece.kind, piece.rot, piece.x, y + 1)) y++;
    const dropped: BlocksPieceState = { ...piece, y };
    const merged = blocksMerge(prog.board, cols, rows, dropped);
    const lines = prog.lines + merged.cleared;
    const nextProgress: BlocksProgress = { ...prog, board: merged.board, lines, piece: null };

    if (lines >= s.puzzle.targetLines) {
      nextProgress.finished = true;
      return {
        ...s,
        progress: { ...s.progress, [playerId]: nextProgress },
        winnerId: playerId,
        ended: true,
      };
    }

    const nextPiece = spawnPiece(s.puzzle, piece.index + 1);
    if (
      !nextPiece ||
      !blocksCanPlace(
        merged.board,
        cols,
        rows,
        nextPiece.kind,
        nextPiece.rot,
        nextPiece.x,
        nextPiece.y,
      )
    ) {
      nextProgress.toppedOut = true;
      nextProgress.finished = true;
      const remaining = s.players.filter(
        (p) => p !== playerId && !s.progress[p]?.finished && !s.progress[p]?.toppedOut,
      );
      if (s.players.length > 1 && remaining.length > 0) {
        return {
          ...s,
          progress: { ...s.progress, [playerId]: nextProgress },
          winnerId: remaining[0] ?? null,
          ended: true,
        };
      }
      return { ...s, progress: { ...s.progress, [playerId]: nextProgress }, ended: true };
    }

    nextProgress.piece = nextPiece;
    return { ...s, progress: { ...s.progress, [playerId]: nextProgress } };
  },

  view(s, playerId) {
    return {
      me: playerId,
      players: s.players,
      puzzle: s.puzzle,
      progress: s.progress,
      winnerId: s.winnerId,
      ended: s.ended,
    };
  },

  activePlayers(s) {
    if (s.winnerId || s.ended) return [];
    return s.players.filter((p) => !s.progress[p]?.finished && !s.progress[p]?.toppedOut);
  },

  result(s) {
    if (s.winnerId) return { winners: [s.winnerId] };
    if (s.ended) return { winners: [] };
    return undefined;
  },

  legalActions(s, playerId) {
    const prog = s.progress[playerId];
    if (s.winnerId || s.ended || !prog?.piece || prog.finished || prog.toppedOut) return [];
    // Amostra representativa: soltar a peça atual sempre é uma ação legal e faz o jogo avançar.
    return [{ type: 'drop' as const }];
  },
};
