import { describe, expect, test } from 'bun:test';
import {
  arrowCanExit,
  arrowPath,
  generateArrowPuzzle,
  generateRings,
  RINGS_PRESETS,
  ringAngleAt,
  ringsPreset,
} from '@jogos/shared';
import { arrowsEngine } from './arrows/engine.ts';
import { ringsEngine } from './rings/engine.ts';
import { PLAYERS, randomPlayout, seeded } from './testing.ts';

const [A, B] = PLAYERS as [string, string];

describe('Setas Escapam', () => {
  test('gerador produz puzzles solucionáveis em todas as variantes', () => {
    let x = 7;
    const rng = () => {
      x = (Math.imul(x, 1103515245) + 12345) >>> 0;
      return x / 2 ** 32;
    };
    for (const variant of ['classico', 'desafio']) {
      for (let i = 0; i < 30; i++) {
        const puzzle = generateArrowPuzzle(
          variant === 'desafio' ? 7 : 5,
          variant === 'desafio' ? 20 : 12,
          rng,
        );
        expect(puzzle.arrows.length).toBeGreaterThanOrEqual(4);
        // Nenhuma seta nasce com o caminho bloqueado por outra já colocada.
        const removed: number[] = [];
        for (const arrow of [...puzzle.arrows].reverse()) {
          expect(arrowCanExit(puzzle, arrow.id, removed)).toBe(true);
          removed.push(arrow.id);
        }
      }
    }
  });

  test('caminho até a borda não inclui a própria casa', () => {
    const puzzle = generateArrowPuzzle(3, 1, seeded(2));
    const arrow = puzzle.arrows[0];
    if (!arrow) throw new Error('sem seta');
    expect(arrowPath(puzzle, arrow)).not.toContain(arrow.row * 3 + arrow.col);
  });

  test('seta bloqueada é recusada e seta livre sai', () => {
    const rng = seeded(11);
    let s = arrowsEngine.init([A, B], 'classico', rng);
    const free = arrowsEngine.legalActions(s, A, rng);
    expect(free.length).toBeGreaterThan(0);
    const blocked = s.puzzle.arrows.find(
      (a) => !free.some((m) => m.type === 'tap' && m.arrow === a.id),
    );
    if (blocked)
      expect(() => arrowsEngine.act(s, A, { type: 'tap', arrow: blocked.id }, rng)).toThrow(
        'caminho',
      );
    const move = free[0];
    if (move?.type !== 'tap') throw new Error('ação inválida');
    s = arrowsEngine.act(s, A, move, rng);
    expect(s.progress[A]?.removed).toEqual([move.arrow]);
    // O outro jogador tem o próprio progresso, independente.
    expect(s.progress[B]?.removed).toEqual([]);
    expect(arrowsEngine.view(s, B).progress[A]?.removed).toEqual([move.arrow]);
  });

  test('quem termina primeiro vence e encerra a disputa', () => {
    const rng = seeded(5);
    let s = arrowsEngine.init([A, B], 'classico', rng);
    while (!s.progress[A]?.finished) {
      const moves = arrowsEngine.legalActions(s, A, rng);
      const m = moves[0];
      if (m?.type !== 'tap') throw new Error('sem jogada');
      s = arrowsEngine.act(s, A, m, rng);
    }
    expect(s.winnerId).toBe(A);
    expect(arrowsEngine.result(s)).toEqual({ winners: [A] });
    expect(arrowsEngine.activePlayers(s)).toEqual([]);
    expect(() => arrowsEngine.act(s, B, { type: 'tap', arrow: 0 }, rng)).toThrow('terminou');
  });

  test('solo e duelo terminam em partidas aleatórias', () => {
    for (const players of [1, 2]) {
      for (let seed = 1; seed <= 8; seed++) {
        randomPlayout(arrowsEngine, {
          players,
          variant: seed % 2 ? 'classico' : 'desafio',
          seed,
        });
      }
    }
  });
});

describe('Números em Órbita', () => {
  test('presets têm exatamente a quantidade de números anunciada', () => {
    for (const [variant, preset] of Object.entries(RINGS_PRESETS)) {
      const rings = generateRings(variant, seeded(3));
      const values = rings.rings.flatMap((r) => r.values).sort((a, b) => a - b);
      expect(rings.count).toBe(preset.count);
      expect(values).toHaveLength(preset.count);
      expect(values[0]).toBe(1);
      expect(values[values.length - 1]).toBe(preset.count);
      expect(new Set(values).size).toBe(preset.count);
    }
    expect(ringsPreset('inexistente').count).toBe(30);
  });

  test('os anéis giram em velocidades/direções diferentes', () => {
    const rings = generateRings('30', seeded(1));
    const moving = rings.rings.filter((r) => r.speedDeg > 0);
    expect(moving.length).toBeGreaterThan(1);
    expect(new Set(moving.map((r) => `${r.direction}:${r.speedDeg}`)).size).toBeGreaterThan(1);
    const r = moving[0];
    if (!r) throw new Error('sem anel');
    expect(ringAngleAt(r, 1000)).toBeCloseTo(r.phaseDeg + r.direction * r.speedDeg, 5);
  });

  test('sequência certa avança; número errado conta erro sem revelar a resposta', () => {
    const rng = seeded(4);
    let s = ringsEngine.init([A, B], '30', rng);
    s = ringsEngine.act(s, A, { type: 'pick', value: 1 }, rng);
    expect(s.progress[A]?.next).toBe(2);
    s = ringsEngine.act(s, A, { type: 'pick', value: 30 }, rng);
    expect(s.progress[A]?.next).toBe(2);
    expect(s.progress[A]?.mistakes).toBe(1);
    expect(s.progress[B]?.next).toBe(1);
    s = ringsEngine.act(s, A, { type: 'pick', value: 2 }, rng);
    expect(s.progress[A]?.next).toBe(3);
  });

  test('clicar fora do tabuleiro é recusado', () => {
    const rng = seeded(4);
    const s = ringsEngine.init([A], '30', rng);
    expect(() => ringsEngine.act(s, A, { type: 'pick', value: 31 }, rng)).toThrow(
      'fora do tabuleiro',
    );
  });

  test('quem completa a sequência primeiro vence', () => {
    const rng = seeded(8);
    let s = ringsEngine.init([A, B], '30', rng);
    for (let n = 1; n <= 30; n++) s = ringsEngine.act(s, A, { type: 'pick', value: n }, rng);
    expect(s.winnerId).toBe(A);
    expect(ringsEngine.result(s)).toEqual({ winners: [A] });
    expect(s.progress[B]?.finished).toBe(false);
    expect(() => ringsEngine.act(s, B, { type: 'pick', value: 1 }, rng)).toThrow('terminou');
  });

  test('visão mostra o progresso dos dois jogadores', () => {
    const rng = seeded(8);
    let s = ringsEngine.init([A, B], '30', rng);
    s = ringsEngine.act(s, A, { type: 'pick', value: 1 }, rng);
    const v = ringsEngine.view(s, B);
    expect(v.progress[A]?.next).toBe(2);
    expect(v.progress[B]?.next).toBe(1);
  });

  test('solo e duelo terminam em partidas aleatórias', () => {
    for (const players of [1, 2]) {
      for (let seed = 1; seed <= 8; seed++) {
        randomPlayout(ringsEngine, { players, variant: seed % 2 ? '30' : '50', seed });
      }
    }
  });
});
