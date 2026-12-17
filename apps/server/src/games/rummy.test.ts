import { describe, expect, test } from 'bun:test';
import type { Card } from '@jogos/shared';
import { buracoEngine } from './buraco/engine.ts';
import { describeGame, orderSequence, orderSet } from './rummy/engine.ts';
import { PLAYERS, randomPlayout, seeded } from './testing.ts';
import { trancaEngine } from './tranca/engine.ts';

const c = (rank: Card['rank'], suit: Card['suit'], id?: number): Card => ({ rank, suit, id });
const [A, B] = PLAYERS as [string, string];

describe('validação de jogos', () => {
  test('sequências do buraco', () => {
    expect(orderSequence([c('5', 'copas'), c('3', 'copas'), c('4', 'copas')])?.map((x) => x.rank)).toEqual(['3', '4', '5']);
    expect(orderSequence([c('5', 'copas'), c('3', 'copas'), c('4', 'paus')])).toBeNull();
    // curinga no buraco
    expect(orderSequence([c('5', 'copas'), c('2', 'paus'), c('7', 'copas')])?.map((x) => x.rank)).toEqual(['5', '2', '7']);
    // dois curingas: inválido
    expect(orderSequence([c('5', 'copas'), c('2', 'paus'), c('2', 'ouros'), c('8', 'copas')])).toBeNull();
    // 2 natural (A-2-3)
    const nat = orderSequence([c('A', 'copas'), c('2', 'copas'), c('3', 'copas')]);
    expect(nat).not.toBeNull();
    expect(describeGame(nat as Card[], 'sequence').clean).toBe(true);
    // Ás alto
    expect(orderSequence([c('Q', 'ouros'), c('K', 'ouros'), c('A', 'ouros')])).not.toBeNull();
    expect(orderSequence([c('K', 'ouros'), c('A', 'ouros'), c('3', 'ouros')])).toBeNull();
  });
  test('jogos da tranca', () => {
    expect(orderSet([c('9', 'copas'), c('9', 'paus'), c('9', 'ouros')])).not.toBeNull();
    expect(orderSet([c('9', 'copas'), c('9', 'paus'), c('2', 'ouros')])).not.toBeNull();
    expect(orderSet([c('9', 'copas'), c('2', 'paus'), c('2', 'ouros')])).toBeNull();
    expect(orderSet([c('3', 'copas'), c('3', 'paus'), c('3', 'ouros')])).toBeNull();
  });
  test('canastra limpa e suja', () => {
    const seq = ['3', '4', '5', '6', '7', '8', '9'].map((r) => c(r as Card['rank'], 'espadas'));
    expect(describeGame(seq, 'sequence')).toMatchObject({ canastra: true, clean: true });
    const dirty = orderSequence([...seq.slice(0, 6), c('2', 'ouros')]) as Card[];
    expect(describeGame(dirty, 'sequence')).toMatchObject({ canastra: true, clean: false });
  });
});

describe('buraco', () => {
  test('mãos e mortos ocultos; 11 cartas', () => {
    const s = buracoEngine.init([A, B], 'fechado', seeded());
    const v = buracoEngine.view(s, A);
    expect(v.hand).toHaveLength(11);
    expect(v.handCounts[B]).toBe(11);
    expect(JSON.stringify(v)).not.toContain('mortos"');
    expect(v.mortosLeft).toBe(2);
  });
  test('não pode bater sem morto', () => {
    const rng = seeded(3);
    let s = buracoEngine.init([A, B], 'fechado', rng);
    s = buracoEngine.act(s, A, { type: 'draw', from: 'deck' }, rng);
    s = { ...s, hands: { ...s.hands, [A]: [c('4', 'copas', 900)] } };
    // descartar a última carta com morto disponível → pega o morto
    const n = buracoEngine.act(s, A, { type: 'discard', card: 0 }, rng);
    expect(n.mortoTaken[0]).toBe(true);
    expect(n.hands[A]).toHaveLength(11);
  });
  test('partidas aleatórias terminam (2 e 4 jogadores)', () => {
    for (let seed = 1; seed <= 3; seed++) {
      randomPlayout(buracoEngine, { players: seed % 2 ? 2 : 4, variant: 'fechado', seed, maxSteps: 60_000 });
    }
  });
});

describe('tranca', () => {
  test('3 vermelhos nunca ficam na mão', () => {
    const s = trancaEngine.init([A, B], 'classica', seeded(11));
    for (const p of [A, B]) {
      expect(s.hands[p]?.some((x) => x.rank === '3' && (x.suit === 'ouros' || x.suit === 'copas'))).toBe(false);
    }
  });
  test('3 preto descartado tranca o lixo', () => {
    const rng = seeded(2);
    let s = trancaEngine.init([A, B], 'classica', rng);
    s = trancaEngine.act(s, A, { type: 'draw', from: 'deck' }, rng);
    s = { ...s, hands: { ...s.hands, [A]: [...(s.hands[A] ?? []), c('3', 'paus', 999)] } };
    s = trancaEngine.act(s, A, { type: 'discard', card: (s.hands[A] ?? []).length - 1 }, rng);
    expect(s.locked).toBe(true);
    expect(() => trancaEngine.act(s, B, { type: 'draw', from: 'discard' }, rng)).toThrow('trancado');
  });
  test('partidas aleatórias terminam', () => {
    for (let seed = 1; seed <= 3; seed++) {
      randomPlayout(trancaEngine, { players: seed % 2 ? 2 : 4, variant: 'classica', seed, maxSteps: 60_000 });
    }
  });
});
