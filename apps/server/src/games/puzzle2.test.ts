import { describe, expect, test } from 'bun:test';
import {
  generateLightsPuzzle,
  jugApply,
  lightsSolved,
  lightsToggleBoard,
  minJugMoves,
  solveLights,
} from '@jogos/shared';
import { differencesEngine } from './differences/engine.ts';
import { jugsEngine } from './jugs/engine.ts';
import { lightsEngine } from './lights/engine.ts';
import { simonEngine } from './simon/engine.ts';
import { PLAYERS, randomPlayout, seeded } from './testing.ts';

const [A, B] = PLAYERS as [string, string];

describe('Caminho de Luz', () => {
  test('toque inverte a casa e as vizinhas ortogonais', () => {
    const board = '0'.repeat(25);
    const after = lightsToggleBoard(5, board, 12);
    expect([...after].filter((c) => c === '1')).toHaveLength(5);
  });

  test('resolvedor acende qualquer tabuleiro gerado', () => {
    const rng = seeded(21);
    for (let i = 0; i < 30; i++) {
      const puzzle = generateLightsPuzzle(i % 2 ? 7 : 5, 14, rng);
      let board = puzzle.initial;
      const moves = solveLights(puzzle.size, board);
      expect(moves.length).toBeGreaterThan(0);
      for (const cell of moves) board = lightsToggleBoard(puzzle.size, board, cell);
      expect(lightsSolved(board)).toBe(true);
    }
  });

  test('cada jogador tem o seu tabuleiro; quem acende tudo primeiro vence', () => {
    const rng = seeded(3);
    let s = lightsEngine.init([A, B], '5', rng);
    const movesA = lightsEngine.legalActions(s, A, rng);
    const first = movesA[0];
    if (!first) throw new Error('sem jogada');
    s = lightsEngine.act(s, A, first, rng);
    expect(s.progress[A]?.board).not.toBe(s.progress[B]?.board);
    expect(s.progress[B]?.board).toBe(s.puzzle.initial);
    expect(lightsEngine.view(s, B).progress[A]?.moves).toBe(1);
    while (!s.winnerId) {
      const move = lightsEngine.legalActions(s, A, rng)[0];
      if (!move) throw new Error('sem jogada');
      s = lightsEngine.act(s, A, move, rng);
    }
    expect(s.winnerId).toBe(A);
    expect(lightsEngine.result(s)).toEqual({ winners: [A] });
  });

  test('solo e duelo terminam em partidas aleatórias', () => {
    for (const players of [1, 2]) {
      for (let seed = 1; seed <= 6; seed++) {
        randomPlayout(lightsEngine, { players, variant: seed % 2 ? '5' : '7', seed });
      }
    }
  });
});

describe('Conta-Gotas', () => {
  test('operações e menor número de movimentos do clássico 3 e 5', () => {
    expect(jugApply([3, 5], [3, 0], { type: 'pour', jug: 0 })).toEqual([0, 3]);
    expect(jugApply([3, 5], [0, 3], { type: 'fill', jug: 1 })).toEqual([0, 5]);
    expect(minJugMoves([3, 5], 4)).toBe(6);
    expect(minJugMoves([5, 7], 6)).toBe(10);
  });

  test('quem chega ao alvo primeiro vence e o outro continua no seu estado', () => {
    const rng = seeded(4);
    let s = jugsEngine.init([A, B], 'classico', rng);
    expect(s.puzzle.minMoves).toBe(6);
    const seq = [
      { type: 'fill' as const, jug: 1 as const },
      { type: 'pour' as const, jug: 1 as const },
      { type: 'empty' as const, jug: 0 as const },
      { type: 'pour' as const, jug: 1 as const },
      { type: 'fill' as const, jug: 1 as const },
      { type: 'pour' as const, jug: 1 as const },
    ];
    for (const action of seq) s = jugsEngine.act(s, A, action, rng);
    expect(s.progress[A]?.amounts).toEqual([3, 4]);
    expect(s.progress[A]?.finished).toBe(true);
    expect(s.winnerId).toBe(A);
    expect(s.progress[B]?.amounts).toEqual([0, 0]);
  });

  test('solo e duelo terminam em partidas aleatórias', () => {
    for (const players of [1, 2]) {
      for (let seed = 1; seed <= 8; seed++) {
        randomPlayout(jugsEngine, { players, variant: seed % 2 ? 'classico' : 'desafio', seed });
      }
    }
  });
});

describe('Diferenças', () => {
  test('acerto marca a casa; erro conta e não encerra', () => {
    const rng = seeded(7);
    let s = differencesEngine.init([A, B], '6', rng);
    const diff = s.puzzle.diffs[0] as number;
    s = differencesEngine.act(s, A, { type: 'find', cell: diff }, rng);
    expect(s.progress[A]?.found).toEqual([diff]);
    s = differencesEngine.act(s, A, { type: 'find', cell: diff }, rng);
    expect(s.progress[A]?.mistakes).toBe(1);
    expect(s.winnerId).toBeNull();
    for (const cell of s.puzzle.diffs.slice(1))
      s = differencesEngine.act(s, A, { type: 'find', cell }, rng);
    expect(s.winnerId).toBe(A);
  });

  test('a visão não entrega as casas diferentes (ficam no servidor)', () => {
    const rng = seeded(14);
    const state = differencesEngine.init([A, B], '8', rng);
    const view = differencesEngine.view(state, A) as unknown as { puzzle: { diffs?: number[] } };
    expect(view.puzzle.diffs).toBeUndefined();
    expect(JSON.stringify(view)).not.toContain('"diffs"');
  });

  test('diferenças são realmente diferentes nas duas imagens', () => {
    const rng = seeded(12);
    for (let i = 0; i < 20; i++) {
      const s = differencesEngine.init([A], '8', rng);
      expect(s.puzzle.diffs).toHaveLength(8);
      for (const cell of s.puzzle.diffs) {
        expect(s.puzzle.left[cell]).not.toBe(s.puzzle.right[cell]);
      }
      expect(lightsSolved('1'.repeat(64))).toBe(true);
    }
  });

  test('solo e duelo terminam em partidas aleatórias', () => {
    for (const players of [1, 2]) {
      for (let seed = 1; seed <= 5; seed++) {
        randomPlayout(differencesEngine, { players, variant: seed % 2 ? '6' : '8', seed });
      }
    }
  });
});

describe('Sequência de Cores', () => {
  test('sequência cresce e erro reinicia a rodada', () => {
    const rng = seeded(5);
    let s = simonEngine.init([A, B], '6', rng);
    const first = s.puzzle.sequence[0] as 'red';
    s = simonEngine.act(s, A, { type: 'press', color: first }, rng);
    expect(s.progress[A]?.round).toBe(1);
    const again = s.puzzle.sequence[0] as 'red';
    s = simonEngine.act(s, A, { type: 'press', color: again }, rng);
    expect(s.progress[A]?.input).toEqual([again]);
    const wrong = again === 'red' ? 'blue' : 'red';
    s = simonEngine.act(s, A, { type: 'press', color: wrong }, rng);
    expect(s.progress[A]?.input).toEqual([]);
    expect(s.progress[A]?.mistakes).toBe(1);
    expect(s.progress[A]?.round).toBe(1);
  });

  test('a mesma sequência para os dois; quem completa primeiro vence', () => {
    const rng = seeded(9);
    let s = simonEngine.init([A, B], '6', rng);
    for (let n = 0; n < 6; n++) {
      for (let i = 0; i <= n; i++) {
        const color = s.puzzle.sequence[i];
        if (!color) throw new Error('sem cor');
        s = simonEngine.act(s, A, { type: 'press', color }, rng);
      }
    }
    expect(s.progress[A]?.finished).toBe(true);
    expect(s.progress[B]?.round).toBe(0);
    expect(s.winnerId).toBe(A);
    expect(simonEngine.result(s)).toEqual({ winners: [A] });
  });

  test('solo e duelo terminam em partidas aleatórias', () => {
    for (const players of [1, 2]) {
      for (let seed = 1; seed <= 6; seed++) {
        randomPlayout(simonEngine, { players, variant: seed % 2 ? '6' : '10', seed });
      }
    }
  });
});
