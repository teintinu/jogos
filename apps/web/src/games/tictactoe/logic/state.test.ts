import { describe, expect, test } from 'bun:test';
import type { MoveRecord } from '@jogos/shared';
import { applyMove, initialState, outcomeAfter, replay, winnerMark } from './state';

const mv = (turnNumber: number, cell: number): MoveRecord => ({
  roomId: 'r',
  turnNumber,
  playerId: turnNumber % 2 ? 'a' : 'b',
  move: { cell },
  createdAt: 0,
});

describe('jogo da velha', () => {
  test('X vence na diagonal', () => {
    const s = replay([mv(1, 0), mv(2, 1), mv(3, 4), mv(4, 2), mv(5, 8)]);
    expect(s.lineOwner).toBe('X');
    expect(s.line).toEqual([0, 4, 8]);
    expect(outcomeAfter(s, ['a', 'b'], 'classic')).toEqual({
      kind: 'finished',
      winnerId: 'a',
      reason: 'normal',
    });
  });

  test('misère: quem alinha perde', () => {
    const s = replay([mv(1, 0), mv(2, 1), mv(3, 4), mv(4, 2), mv(5, 8)]);
    expect(winnerMark(s, 'misere')).toBe('O');
  });

  test('replay ignora jogada em casa ocupada e ordena por turno', () => {
    const s = replay([mv(2, 0), mv(1, 0)]);
    expect(s.board.filter(Boolean)).toHaveLength(1);
    expect(s.turn).toBe('O');
  });

  test('empate', () => {
    const order = [0, 1, 2, 4, 3, 5, 7, 6, 8];
    const s = replay(order.map((c, i) => mv(i + 1, c)));
    expect(s.full).toBe(true);
    expect(s.lineOwner).toBeNull();
    expect(outcomeAfter(s, ['a', 'b'], 'classic')).toMatchObject({
      winnerId: null,
      reason: 'draw',
    });
  });

  test('próximo jogador', () => {
    const s = applyMove(initialState(), { cell: 4 });
    expect(outcomeAfter(s, ['a', 'b'], 'classic')).toEqual({ kind: 'next', nextPlayerId: 'b' });
    expect(() => applyMove(s, { cell: 4 })).toThrow('Casa ocupada');
  });
});
