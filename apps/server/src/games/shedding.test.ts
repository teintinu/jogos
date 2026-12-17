import { describe, expect, test } from 'bun:test';
import type { Card } from '@jogos/shared';
import { burroEngine } from './burro/engine.ts';
import { buildColorDeck, fourColorsEngine } from './fourcolors/engine.ts';
import { mauMauEngine } from './maumau/engine.ts';
import { isGroup, partition, pifeEngine } from './pife/engine.ts';
import { PLAYERS, randomPlayout, seeded } from './testing.ts';

const [A, B, C] = PLAYERS as [string, string, string];
const c = (rank: Card['rank'], suit: Card['suit']): Card => ({ rank, suit });

describe('quatro cores', () => {
  test('baralho de 108 cartas', () => expect(buildColorDeck()).toHaveLength(108));
  test('mesa nunca abre com carta de ação', () => {
    for (let seed = 1; seed < 30; seed++) {
      const s = fourColorsEngine.init([A, B], 'classico', seeded(seed));
      expect(s.discard[0]?.value).toMatch(/^\d$/);
    }
  });
  test('esquecer de avisar a última carta gera penalidade', () => {
    const rng = seeded(4);
    let s = fourColorsEngine.init([A, B], 'classico', rng);
    const top = s.discard[0];
    s = { ...s, hands: { ...s.hands, [A]: [{ id: 900, color: top?.color ?? 'azul', value: '5' }, { id: 901, color: 'verde', value: '9' }] } };
    s = fourColorsEngine.act(s, A, { type: 'play', card: 0 }, rng);
    expect(s.hands[A]).toHaveLength(3);
  });
  test('partidas aleatórias terminam (clássico e acumula)', () => {
    for (let seed = 1; seed <= 8; seed++) {
      randomPlayout(fourColorsEngine, { players: 2 + (seed % 5), variant: seed % 2 ? 'classico' : 'acumula', seed });
    }
  });
});

describe('mau mau', () => {
  test('partidas aleatórias terminam', () => {
    for (let seed = 1; seed <= 8; seed++) randomPlayout(mauMauEngine, { players: 2 + (seed % 4), variant: 'classico', seed });
  });
});

describe('burro', () => {
  test('o último com cartas é o burro', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { state } = randomPlayout(burroEngine, { players: 2 + (seed % 4), variant: 'classico', seed });
      const r = burroEngine.result(state);
      expect(r?.winners.length).toBe(state.players.length - (state.loser ? 1 : 0));
    }
  });
});

describe('pife', () => {
  test('trincas e sequências', () => {
    expect(isGroup([c('7', 'ouros'), c('7', 'copas'), c('7', 'paus')])).toBe(true);
    expect(isGroup([c('7', 'ouros'), c('7', 'ouros'), c('7', 'paus')])).toBe(false);
    expect(isGroup([c('Q', 'copas'), c('K', 'copas'), c('A', 'copas')])).toBe(true);
    expect(isGroup([c('A', 'copas'), c('2', 'copas'), c('3', 'copas')])).toBe(true);
    expect(isGroup([c('K', 'copas'), c('A', 'copas'), c('2', 'copas')])).toBe(false);
  });
  test('partição em 3 jogos', () => {
    const hand = [
      c('7', 'ouros'), c('7', 'copas'), c('7', 'paus'),
      c('3', 'espadas'), c('4', 'espadas'), c('5', 'espadas'),
      c('J', 'ouros'), c('Q', 'ouros'), c('K', 'ouros'),
    ];
    expect(partition(hand)).toHaveLength(3);
    expect(partition([...hand.slice(0, 8), c('2', 'paus')])).toBeNull();
  });
  test('bater com jogo válido encerra; inválido é recusado', () => {
    const rng = seeded();
    let s = pifeEngine.init([A, B], 'classico', rng);
    s = pifeEngine.act(s, A, { type: 'draw', from: 'deck' }, rng);
    expect(() => pifeEngine.act(s, A, { type: 'knock', card: 0 }, rng)).toThrow();
    const win = [
      c('7', 'ouros'), c('7', 'copas'), c('7', 'paus'),
      c('3', 'espadas'), c('4', 'espadas'), c('5', 'espadas'),
      c('J', 'ouros'), c('Q', 'ouros'), c('K', 'ouros'), c('2', 'paus'),
    ];
    s = { ...s, hands: { ...s.hands, [A]: win } };
    s = pifeEngine.act(s, A, { type: 'knock', card: 9 }, rng);
    expect(pifeEngine.result(s)).toEqual({ winners: [A] });
  });
  test('2000 jogadas aleatórias sem erro (reembaralha o lixo)', () => {
    const rng = seeded(8);
    let s = pifeEngine.init([A, B, C], 'classico', rng);
    for (let i = 0; i < 2000 && !pifeEngine.result(s); i++) {
      const p = pifeEngine.activePlayers(s)[0] as string;
      const acts = pifeEngine.legalActions(s, p, rng);
      const a = acts.find((x) => x.type === 'knock') ?? acts[Math.floor(rng() * acts.length)];
      if (!a) throw new Error('sem ação');
      s = pifeEngine.act(s, p, a, rng);
    }
    const total = Object.values(s.hands).reduce((n, h) => n + h.length, 0) + s.deck.length + s.discard.length;
    expect(total).toBe(104);
  });
});
