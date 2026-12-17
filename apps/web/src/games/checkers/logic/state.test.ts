import { describe, expect, test } from 'bun:test';
import { randomPerfectPlayout } from '../../perfect';
import { type CheckersState, checkers, legalSeqs, type Piece } from './state';

function empty(n = 8): CheckersState {
  return {
    n,
    board: Array(n * n).fill(null),
    turn: 0,
    quietKingMoves: 0,
    winner: undefined,
    lastPath: null,
  };
}
const at = (r: number, c: number, n = 8) => r * n + c;
const man = (owner: number): Piece => ({ owner, king: false });
const king = (owner: number): Piece => ({ owner, king: true });

describe('damas', () => {
  test('abertura brasileira: 7 lances', () => {
    expect(legalSeqs(checkers.init('brasileira'))).toHaveLength(7);
  });

  test('captura é obrigatória', () => {
    const s = empty();
    s.board[at(5, 2)] = man(0);
    s.board[at(4, 3)] = man(1);
    s.board[at(6, 7)] = man(0);
    const moves = legalSeqs(s);
    expect(moves).toHaveLength(1);
    expect(moves[0]?.path).toEqual([at(5, 2), at(3, 4)]);
  });

  test('lei da maioria: obrigatório capturar o máximo', () => {
    const s = empty();
    s.board[at(7, 0)] = man(0);
    s.board[at(6, 1)] = man(1); // captura simples para (5,2)…
    s.board[at(4, 3)] = man(1); // …que continua para (3,4)
    s.board[at(5, 6)] = man(0);
    s.board[at(4, 7)] = man(1); // captura única do outro peão? (4,7) borda: não capturável
    const moves = legalSeqs(s);
    expect(moves.every((m) => m.captured.length === 2)).toBe(true);
  });

  test('peão captura para trás', () => {
    const s = empty();
    s.board[at(3, 2)] = man(0);
    s.board[at(4, 3)] = man(1);
    expect(legalSeqs(s)[0]?.path).toEqual([at(3, 2), at(5, 4)]);
  });

  test('dama voadora captura à distância', () => {
    const s = empty();
    s.board[at(7, 0)] = king(0);
    s.board[at(3, 4)] = man(1);
    const moves = legalSeqs(s);
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.every((m) => m.captured.includes(at(3, 4)))).toBe(true);
    expect(moves.map((m) => m.path.at(-1))).toContain(at(1, 6));
  });

  test('promoção no fim do lance', () => {
    const s = empty();
    s.board[at(1, 2)] = man(0);
    s.board[at(7, 7)] = man(1);
    const n = checkers.apply(s, { path: [at(1, 2), at(0, 1)] }, 'brasileira');
    expect(n.board[at(0, 1)]).toEqual({ owner: 0, king: true });
  });

  test('partidas aleatórias terminam', () => {
    for (let seed = 1; seed < 15; seed++) {
      expect(
        randomPerfectPlayout(checkers, seed % 3 ? 'brasileira' : 'internacional', seed, 20000),
      ).toBeTruthy();
    }
  });
});
