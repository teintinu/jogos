import { describe, expect, test } from 'bun:test';
import type { Card } from '@jogos/shared';
import { randomPlayout, seeded } from '../testing.ts';
import { cardStrength, manilhaRank, resolveHand, trucoEngine } from './engine.ts';

const A = 'alice';
const B = 'bob';

describe('truco: regras básicas', () => {
  test('manilha é o próximo rank após a vira (cíclico)', () => {
    expect(manilhaRank({ rank: '7', suit: 'ouros' })).toBe('Q');
    expect(manilhaRank({ rank: '3', suit: 'paus' })).toBe('4');
  });

  test('manilha vence qualquer carta comum; zap (paus) é a maior', () => {
    const vira: Card = { rank: '3', suit: 'ouros' }; // manilha = 4
    const zap = cardStrength({ rank: '4', suit: 'paus' }, vira);
    const pica = cardStrength({ rank: '4', suit: 'ouros' }, vira);
    const tres = cardStrength({ rank: '3', suit: 'copas' }, vira);
    expect(zap).toBeGreaterThan(pica);
    expect(pica).toBeGreaterThan(tres);
  });

  test('resolveHand cobre os empates', () => {
    expect(resolveHand([A])).toBeUndefined();
    expect(resolveHand([A, A])).toBe(A);
    expect(resolveHand([null, B])).toBe(B);
    expect(resolveHand([A, null])).toBe(A);
    expect(resolveHand([A, B, null])).toBe(A);
    expect(resolveHand([null, null, B])).toBe(B);
    expect(resolveHand([null, null, null])).toBeNull();
    expect(resolveHand([A, B])).toBeUndefined();
  });
});

describe('truco: engine', () => {
  test('init distribui 3 cartas para cada e a visão esconde a mão do oponente', () => {
    const s = trucoEngine.init([A, B], 'paulista', seeded());
    const v = trucoEngine.view(s, A);
    expect(v.myHand).toHaveLength(3);
    expect(v.opponentCardCount).toBe(3);
    expect(JSON.stringify(v)).not.toContain(JSON.stringify(s.hands[B]));
    expect(v).not.toHaveProperty('hands');
    expect(v).not.toHaveProperty('deck');
  });

  test('não permite jogar fora da vez', () => {
    const s = trucoEngine.init([A, B], 'paulista', seeded());
    expect(() => trucoEngine.act(s, B, { type: 'play', cardIndex: 0 }, seeded())).toThrow('Não é sua vez');
  });

  test('truco → correr dá o ponto ao pedinte e inicia nova mão', () => {
    let s = trucoEngine.init([A, B], 'paulista', seeded());
    s = trucoEngine.act(s, A, { type: 'truco' }, seeded());
    expect(trucoEngine.activePlayers(s)).toEqual([B]);
    s = trucoEngine.act(s, B, { type: 'fold' }, seeded());
    expect(s.score[A]).toBe(1);
    expect(s.handNumber).toBe(2);
    expect(s.handStarter).toBe(B);
  });

  test('truco aceito faz a mão valer 3', () => {
    let s = trucoEngine.init([A, B], 'paulista', seeded());
    s = trucoEngine.act(s, A, { type: 'truco' }, seeded());
    s = trucoEngine.act(s, B, { type: 'accept' }, seeded());
    expect(s.handValue).toBe(3);
    expect(trucoEngine.activePlayers(s)).toEqual([A]);
    expect(() => trucoEngine.act(s, A, { type: 'truco' }, seeded())).toThrow();
  });

  test('partidas aleatórias sempre terminam com alguém em 12+', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { state } = randomPlayout(trucoEngine, { players: 2, variant: 'paulista', seed });
      expect(Math.max(...Object.values(state.score))).toBeGreaterThanOrEqual(12);
    }
  });
});
