import { describe, expect, test } from 'bun:test';
import { backgammonEngine, type BgState, initialPoints, legalSteps } from './backgammon/engine.ts';
import { absolute, FINISH, ludoEngine } from './ludo/engine.ts';
import { ARMY, battle, randomLayout, ranksEngine } from './ranks/engine.ts';
import { PLAYERS, randomPlayout, seeded } from './testing.ts';

const [A, B] = PLAYERS as [string, string];

describe('gamão', () => {
  test('posição inicial: 15 peças de cada lado', () => {
    const p = initialPoints();
    expect(p.filter((x) => x > 0).reduce((a, b) => a + b, 0)).toBe(15);
    expect(p.filter((x) => x < 0).reduce((a, b) => a + b, 0)).toBe(-15);
  });
  test('peça no bar precisa entrar primeiro', () => {
    const s: BgState = {
      players: [A, B],
      points: initialPoints(),
      bar: [1, 0],
      off: [0, 0],
      turn: 0,
      dice: [3, 5],
      remaining: [3, 5],
      winner: null,
      log: [],
    };
    s.points[24] = 1;
    expect(legalSteps(s).every((st) => st.from === 'bar')).toBe(true);
  });
  test('deve usar o dado maior quando só um pode ser usado', () => {
    const points = Array(26).fill(0);
    points[1] = 1; // única peça (assento 0), já na casa → retirada
    points[24] = -14;
    const s: BgState = { players: [A, B], points, bar: [0, 0], off: [14, 0], turn: 0, dice: [2, 6], remaining: [2, 6], winner: null, log: [] };
    // com 6 retira direto (não há peça mais longe)
    expect(legalSteps(s).map((x) => x.die)).toContain(6);
  });
  test('partidas aleatórias terminam', () => {
    for (let seed = 1; seed <= 4; seed++) randomPlayout(backgammonEngine, { players: 2, variant: 'classico', seed, maxSteps: 5000 });
  });
});

describe('ludo', () => {
  test('cores opostas com 2 jogadores e casas absolutas', () => {
    const s = ludoEngine.init([A, B], 'classico', seeded());
    expect(s.colors[B]).toBe(2);
    expect(absolute(2, 0)).toBe(26);
    expect(absolute(0, 51)).toBeNull();
  });
  test('partidas aleatórias terminam (2 a 4)', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const { state } = randomPlayout(ludoEngine, { players: 2 + (seed % 3), variant: seed % 2 ? 'classico' : 'rapido', seed });
      expect(state.tokens[state.winnerId as string]?.every((t) => t === FINISH)).toBe(true);
    }
  });
});

describe('patentes', () => {
  test('exército de 20 peças e combates', () => {
    expect(ARMY).toHaveLength(20);
    expect(battle('1', '10')).toBe('attacker');
    expect(battle('10', '1')).toBe('attacker');
    expect(battle('3', 'B')).toBe('attacker');
    expect(battle('10', 'B')).toBe('defender');
    expect(battle('5', '5')).toBe('both');
    expect(battle('2', 'F')).toBe('attacker');
  });
  test('layout aleatório válido', () => {
    const rng = seeded(4);
    for (let i = 0; i < 30; i++) expect(randomLayout(rng).filter(Boolean).sort()).toEqual([...ARMY].sort());
  });
  test('patentes inimigas ficam ocultas', () => {
    const rng = seeded(2);
    let s = ranksEngine.init([A, B], 'rapido', rng);
    s = ranksEngine.act(s, A, { type: 'random' }, rng);
    s = ranksEngine.act(s, B, { type: 'random' }, rng);
    const v = ranksEngine.view(s, A);
    expect(v.board.filter((x) => x?.owner === 'enemy').every((x) => x?.rank === null)).toBe(true);
    expect(v.board.filter((x) => x?.owner === 'me').every((x) => x?.rank !== null)).toBe(true);
  });
  test('partidas aleatórias terminam', () => {
    for (let seed = 1; seed <= 5; seed++) randomPlayout(ranksEngine, { players: 2, variant: 'rapido', seed });
  });
});
