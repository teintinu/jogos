import { describe, expect, test } from 'bun:test';
import {
  blocksCanPlace,
  blocksCells,
  blocksSpawnX,
  generateBlocksPuzzle,
  mirrorHintSwap,
  mirrorSolved,
  TETROMINO_ROTATIONS,
} from '@jogos/shared';
import { type BlocksState, blocksEngine } from './blocks/engine.ts';
import { mirrorEngine } from './mirror/engine.ts';
import { PLAYERS, randomPlayout, seeded } from './testing.ts';

const [A, B] = PLAYERS as [string, string];

describe('Torre de Blocos', () => {
  test('peças têm 4 rotações e a fila sempre gera peças', () => {
    for (const rotations of Object.values(TETROMINO_ROTATIONS)) {
      expect(rotations).toHaveLength(4);
      expect(rotations[0]?.cells.length).toBeGreaterThan(0);
    }
    const rng = seeded(2);
    const puzzle = generateBlocksPuzzle('classico', rng);
    expect(puzzle.queue.length).toBeGreaterThan(50);
    expect(puzzle.targetLines).toBe(5);
    expect(generateBlocksPuzzle('rapido', rng).targetLines).toBe(2);
    expect(blocksSpawnX(10, 'I')).toBe(3);
  });

  test('colisão, movimento, rotação e queda', () => {
    const board = ['0'.repeat(10), '0'.repeat(10), '0000110000'];
    expect(blocksCanPlace(board, 10, 3, 'O', 0, 2, 1)).toBe(true);
    expect(blocksCanPlace(board, 10, 3, 'O', 0, 4, 1)).toBe(false);
    const rng = seeded(4);
    let s = blocksEngine.init([A, B], 'rapido', rng);
    const piece = s.progress[A]?.piece;
    if (!piece) throw new Error('sem peça');
    const moved = blocksEngine.act(s, A, { type: 'move', dx: 1 }, rng);
    expect(moved.progress[A]?.piece?.x).toBe(piece.x + 1);
    const rotated = blocksEngine.act(s, A, { type: 'rotate' }, rng);
    expect(rotated.progress[A]?.piece?.rot).toBe(1);
    s = blocksEngine.act(s, A, { type: 'drop' }, rng);
    expect(s.progress[A]?.board.join('')).toContain('1');
    expect(s.progress[A]?.piece?.index).toBe(1);
    // o outro tabuleiro segue vazio
    expect(s.progress[B]?.board.join('')).not.toContain('1');
  });

  test('completar a meta vence', () => {
    const rng = seeded(6);
    const s = blocksEngine.init([A, B], 'rapido', rng);
    const rows = Array.from({ length: 16 }, (_, i) => (i === 15 ? '1111111100' : '0'.repeat(10)));
    const crafted: BlocksState = {
      ...s,
      puzzle: { ...s.puzzle, targetLines: 1 },
      progress: {
        ...s.progress,
        [A]: {
          board: rows,
          piece: { index: 0, kind: 'O', rot: 0, x: 8, y: 0 },
          lines: 0,
          toppedOut: false,
          finished: false,
        },
      },
    };
    const after = blocksEngine.act(crafted, A, { type: 'drop' }, rng);
    expect(after.progress[A]?.lines).toBe(1);
    expect(after.winnerId).toBe(A);
    expect(blocksEngine.result(after)).toEqual({ winners: [A] });
  });

  test('topar no duelo entrega a vitória ao outro; sozinho encerra em empate', () => {
    const rng = seeded(9);
    const base = blocksEngine.init([A, B], 'rapido', rng);
    const fullTop = Array.from({ length: 16 }, () => '1111111110');
    const crafted: BlocksState = {
      ...base,
      progress: {
        ...base.progress,
        [A]: {
          board: fullTop,
          piece: { index: 0, kind: 'I', rot: 0, x: 3, y: 0 },
          lines: 0,
          toppedOut: false,
          finished: false,
        },
      },
    };
    const duel = blocksEngine.act(crafted, A, { type: 'drop' }, rng);
    expect(duel.progress[A]?.toppedOut).toBe(true);
    expect(duel.winnerId).toBe(B);

    const soloBase = blocksEngine.init([A], 'rapido', rng);
    const craftedSolo: BlocksState = {
      ...soloBase,
      progress: {
        ...soloBase.progress,
        [A]: {
          board: fullTop,
          piece: { index: 0, kind: 'I', rot: 0, x: 3, y: 0 },
          lines: 0,
          toppedOut: false,
          finished: false,
        },
      },
    };
    const solo = blocksEngine.act(craftedSolo, A, { type: 'drop' }, rng);
    expect(solo.progress[A]?.toppedOut).toBe(true);
    expect(solo.ended).toBe(true);
    expect(blocksEngine.result(solo)).toEqual({ winners: [] });
  });

  test('solo e duelo terminam em partidas aleatórias', () => {
    for (const players of [1, 2]) {
      for (let seed = 1; seed <= 6; seed++) {
        randomPlayout(blocksEngine, { players, variant: seed % 2 ? 'rapido' : 'classico', seed });
      }
    }
  });
});

describe('Espelho Quebrado', () => {
  test('guia vê o padrão e destaca; montador troca as peças; os dois vencem juntos', () => {
    const rng = seeded(10);
    let s = mirrorEngine.init([A, B], '4', rng);
    const guideView = mirrorEngine.view(s, A);
    const builderView = mirrorEngine.view(s, B);
    expect(guideView.target).not.toBeNull();
    expect(builderView.target).toBeNull();
    expect(mirrorSolved(s.current, s.puzzle.target)).toBe(false);

    s = mirrorEngine.act(s, A, { type: 'ping', cell: 3 }, rng);
    expect(s.ping).toBe(3);
    expect(() => mirrorEngine.act(s, A, { type: 'swap', a: 0, b: 1 }, rng)).toThrow('montador');
    expect(() => mirrorEngine.act(s, B, { type: 'ping', cell: 0 }, rng)).toThrow('guia');

    const hint = mirrorHintSwap(s.current, s.puzzle.target);
    if (!hint) throw new Error('sem dica');
    s = mirrorEngine.act(s, B, { type: 'swap', a: hint.a, b: hint.b }, rng);
    expect(s.ping).toBe(3);
    while (!s.solved) {
      const swap = mirrorHintSwap(s.current, s.puzzle.target);
      if (!swap) throw new Error('sem dica');
      s = mirrorEngine.act(s, B, { type: 'swap', a: swap.a, b: swap.b }, rng);
    }
    expect(mirrorEngine.result(s)).toEqual({ winners: [A, B] });
    expect(mirrorEngine.view(s, B).target).toBeNull();
  });

  test('sozinho vê o padrão e resolve trocando as peças', () => {
    const rng = seeded(12);
    let s = mirrorEngine.init([A], '4', rng);
    expect(mirrorEngine.view(s, A).target).not.toBeNull();
    while (!s.solved) {
      const swap = mirrorHintSwap(s.current, s.puzzle.target);
      if (!swap) throw new Error('sem dica');
      s = mirrorEngine.act(s, A, { type: 'swap', a: swap.a, b: swap.b }, rng);
    }
    expect(mirrorEngine.result(s)).toEqual({ winners: [A] });
  });

  test('solo e duelo terminam em partidas aleatórias', () => {
    for (const players of [1, 2]) {
      for (let seed = 1; seed <= 8; seed++) {
        randomPlayout(mirrorEngine, { players, variant: seed % 2 ? '4' : '5', seed });
      }
    }
  });
});

describe('Torre de Blocos — células da peça', () => {
  test('rotação muda a orientação sem perder blocos', () => {
    for (let rot = 0; rot < 4; rot++) expect(blocksCells('T', rot, 3, 0)).toHaveLength(4);
    const g0 = blocksCells('T', 0, 0, 0);
    const g1 = blocksCells('T', 1, 0, 0);
    expect(g0).not.toEqual(g1);
  });
});
