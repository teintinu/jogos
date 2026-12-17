import { describe, expect, test } from 'bun:test';
import { spyEngine } from './spy/engine.ts';
import { PLAYERS, randomPlayout, seeded } from './testing.ts';
import { werewolfEngine, wolvesFor } from './werewolf/engine.ts';

describe('lobisomem', () => {
  test('quantidade de lobisomens e papéis especiais', () => {
    expect(wolvesFor(5)).toBe(1);
    expect(wolvesFor(8)).toBe(2);
    expect(wolvesFor(12)).toBe(3);
    const s = werewolfEngine.init(PLAYERS.slice(0, 8), 'classico', seeded());
    const roles = Object.values(s.roles);
    expect(roles.filter((r) => r === 'lobisomem')).toHaveLength(2);
    expect(roles).toContain('vidente');
    expect(roles).toContain('medico');
  });
  test('aldeão não descobre papéis; lobisomem vê a matilha', () => {
    const players = PLAYERS.slice(0, 8);
    const s = werewolfEngine.init(players, 'classico', seeded(3));
    const villager = players.find((p) => s.roles[p] === 'aldeao') as string;
    const wolf = players.find((p) => s.roles[p] === 'lobisomem') as string;
    const vv = werewolfEngine.view(s, villager);
    expect(vv.pack).toHaveLength(0);
    expect(Object.keys(vv.revealed)).toHaveLength(0);
    expect(JSON.stringify(vv)).not.toContain('lobisomem"'); // nenhum papel alheio
    expect(werewolfEngine.view(s, wolf).pack).toHaveLength(2);
  });
  test('médico salva a vítima', () => {
    const players = PLAYERS.slice(0, 5);
    const rng = seeded(1);
    let s = werewolfEngine.init(players, 'classico', rng);
    const wolf = players.find((p) => s.roles[p] === 'lobisomem') as string;
    const doc = players.find((p) => s.roles[p] === 'medico') as string;
    const seer = players.find((p) => s.roles[p] === 'vidente') as string;
    const victim = players.find((p) => s.roles[p] === 'aldeao') as string;
    s = werewolfEngine.act(s, wolf, { type: 'night', target: victim }, rng);
    s = werewolfEngine.act(s, seer, { type: 'night', target: wolf }, rng);
    s = werewolfEngine.act(s, doc, { type: 'night', target: victim }, rng);
    expect(s.phase).toBe('day');
    expect(s.alive).toContain(victim);
    expect(s.lastNight).toEqual({ killed: null, saved: true });
    expect(werewolfEngine.view(s, seer).seerResults).toEqual([{ target: wolf, wolf: true }]);
  });
  test('eliminados não falam', () => {
    const players = PLAYERS.slice(0, 5);
    const s = { ...werewolfEngine.init(players, 'simples', seeded()), alive: players.slice(1) };
    expect(werewolfEngine.canChat?.(s, players[0] as string)).toBe(false);
  });
  test('partidas aleatórias terminam (5 a 12 jogadores)', () => {
    for (let n = 5; n <= 12; n++) {
      const { state } = randomPlayout(werewolfEngine, { players: n, variant: n % 2 ? 'classico' : 'simples', seed: n });
      expect(state.winner).not.toBeNull();
    }
  });
});

describe('espião', () => {
  test('o espião não recebe o local', () => {
    const players = PLAYERS.slice(0, 4);
    const s = spyEngine.init(players, '3', seeded());
    const v = spyEngine.view(s, s.spy);
    expect(v.isSpy).toBe(true);
    expect(v.location).toBeNull();
    expect(JSON.stringify({ ...v, locations: [] })).not.toContain(s.location);
    const other = players.find((p) => p !== s.spy) as string;
    expect(spyEngine.view(s, other).location).toBe(s.location);
  });
  test('espião desmascarado → locais pontuam', () => {
    const players = PLAYERS.slice(0, 3);
    const rng = seeded(7);
    let s = spyEngine.init(players, '1', rng);
    for (const p of players) s = spyEngine.act(s, p, { type: 'vote', target: p === s.spy ? players.find((x) => x !== p) ?? null : s.spy }, rng);
    expect(s.over).toBe(true);
    expect(s.scores[s.spy]).toBe(0);
    expect(s.history[0]?.winner).toBe('locais');
  });
  test('partidas aleatórias terminam', () => {
    for (let seed = 1; seed <= 6; seed++) randomPlayout(spyEngine, { players: 3 + (seed % 6), variant: '3', seed });
  });
});
