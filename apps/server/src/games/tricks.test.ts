import { describe, expect, test } from 'bun:test';
import type { Card } from '@jogos/shared';
import { biscaEngine } from './bisca/engine.ts';
import { combos, escopaEngine, escopaValue } from './escopa/engine.ts';
import { cardPoints, heartsEngine, playableIndices } from './hearts/engine.ts';
import { suecaEngine, trickWinner } from './sueca/engine.ts';
import { PLAYERS, randomPlayout, seeded } from './testing.ts';

const c = (rank: Card['rank'], suit: Card['suit']): Card => ({ rank, suit });
const [A, B, C, D] = PLAYERS as [string, string, string, string];

/** Nenhuma visão contém cartas da mão de outro jogador (por id). */
function noLeak(
  engine: { view: (s: never, p: string) => unknown },
  s: { hands: Record<string, Card[]> },
  players: string[],
  publicIds: (number | undefined)[] = [],
) {
  for (const p of players) {
    const v = JSON.stringify(engine.view(s as never, p));
    for (const o of players) {
      if (o === p) continue;
      for (const card of (s.hands[o] ?? []).filter((x) => !publicIds.includes(x.id))) expect(v).not.toMatch(new RegExp(`"id":${card.id}[,}]`));
    }
  }
}

describe('copas', () => {
  test('pontos: copas 1, dama de espadas 13', () => {
    expect(cardPoints(c('5', 'copas'))).toBe(1);
    expect(cardPoints(c('Q', 'espadas'))).toBe(13);
    expect(cardPoints(c('Q', 'paus'))).toBe(0);
  });
  test('troca simultânea de 3 cartas e 2♣ abre', () => {
    const rng = seeded(5);
    let s = heartsEngine.init([A, B, C, D], '100', rng);
    expect(heartsEngine.activePlayers(s)).toHaveLength(4);
    noLeak(heartsEngine, s, [A, B, C, D]);
    for (const p of [A, B, C, D]) s = heartsEngine.act(s, p, { type: 'pass', cards: [0, 1, 2] }, rng);
    expect(s.phase).toBe('play');
    const starter = heartsEngine.activePlayers(s)[0] as string;
    const pl = playableIndices(s, starter);
    expect(pl).toHaveLength(1);
    expect(s.hands[starter]?.[pl[0] as number]).toMatchObject({ rank: '2', suit: 'paus' });
  });
  test('partidas aleatórias terminam', () => {
    for (let seed = 1; seed <= 4; seed++) randomPlayout(heartsEngine, { players: 4, variant: '50', seed });
  });
});

describe('sueca', () => {
  test('trunfo vence; senão maior do naipe de saída', () => {
    const t = [
      { playerId: A, card: c('A', 'copas') },
      { playerId: B, card: c('2', 'paus') },
      { playerId: C, card: c('7', 'copas') },
      { playerId: D, card: c('K', 'ouros') },
    ];
    expect(trickWinner(t, 'paus')).toBe(B);
    expect(trickWinner(t, 'espadas')).toBe(A);
  });
  test('quem dá as cartas recebe o trunfo e ninguém vê as mãos alheias', () => {
    const s = suecaEngine.init([A, B, C, D], '4', seeded());
    expect(s.hands[s.trumpHolder]?.some((x) => x.id === s.trump.id)).toBe(true);
    noLeak(suecaEngine, s, [A, B, C, D], [s.trump.id]); // o trunfo é público
  });
  test('partidas aleatórias terminam e dão vitória a uma dupla', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const { state } = randomPlayout(suecaEngine, { players: 4, variant: '4', seed });
      const r = suecaEngine.result(state);
      expect(r?.winners).toHaveLength(2);
    }
  });
});

describe('bisca', () => {
  test('partidas aleatórias (2 e 4 jogadores)', () => {
    for (let seed = 1; seed <= 6; seed++) randomPlayout(biscaEngine, { players: seed % 2 ? 2 : 4, variant: '3', seed });
  });
  test('baralho não é revelado', () => {
    const s = biscaEngine.init([A, B], '3', seeded());
    const v = biscaEngine.view(s, A);
    expect(v).not.toHaveProperty('deck');
    expect(v.deckCount).toBe(34);
  });
});

describe('escopa', () => {
  test('valores e combinações para 15', () => {
    expect(escopaValue(c('K', 'ouros'))).toBe(10);
    const table = [c('3', 'ouros'), c('2', 'copas'), c('5', 'paus'), c('J', 'paus')];
    // com um 5 na mão, precisa somar 10 na mesa
    expect(combos(table, 10).map((x) => x.sort())).toContainEqual([0, 1, 2]);
    expect(combos(table, 10).map((x) => x.sort())).toContainEqual([1, 3]);
  });
  test('captura inválida é rejeitada', () => {
    const rng = seeded(2);
    const s = escopaEngine.init([A, B], '21', rng);
    expect(() => escopaEngine.act(s, A, { type: 'play', card: 0, capture: [0, 1, 2, 3] }, rng)).toThrow();
  });
  test('partidas aleatórias terminam', () => {
    for (let seed = 1; seed <= 5; seed++) randomPlayout(escopaEngine, { players: seed % 2 ? 2 : 4, variant: '11', seed });
  });
});
