import { describe, expect, test } from 'bun:test';
import { BS_FLEET } from '@jogos/shared';
import { battleshipEngine, randomFleet, validateFleet } from './battleship/engine.ts';
import { duel, rpsEngine } from './rps/engine.ts';
import { scoreRound, stopEngine } from './stop/engine.ts';
import { PLAYERS, randomPlayout, seeded } from './testing.ts';
import { markGuess, normalize, wordDuelEngine } from './wordduel/engine.ts';

const [A, B, C] = PLAYERS as [string, string, string];

describe('batalha naval', () => {
  test('frota aleatória é válida', () => {
    const rng = seeded(3);
    for (let i = 0; i < 50; i++) expect(validateFleet(randomFleet(rng))).toHaveLength(BS_FLEET.length);
  });
  test('rejeita sobreposição', () => {
    expect(() =>
      validateFleet([
        { row: 0, col: 0, len: 5, dir: 'h' },
        { row: 0, col: 0, len: 4, dir: 'v' },
        { row: 2, col: 0, len: 3, dir: 'h' },
        { row: 3, col: 0, len: 3, dir: 'h' },
        { row: 4, col: 0, len: 2, dir: 'h' },
      ]),
    ).toThrow('sobrepostos');
  });
  test('visão nunca revela navios do oponente', () => {
    const rng = seeded(9);
    let s = battleshipEngine.init([A, B], 'classica', rng);
    s = battleshipEngine.act(s, A, { type: 'random' }, rng);
    s = battleshipEngine.act(s, B, { type: 'random' }, rng);
    const v = battleshipEngine.view(s, A);
    const bCells = s.ships[B]?.flatMap((sh) => sh.cells) ?? [];
    expect(Object.keys(v.outgoing)).toHaveLength(0);
    expect(JSON.stringify(v)).not.toContain(JSON.stringify(bCells));
    expect(v.phase).toBe('battle');
  });
  test('partidas aleatórias terminam (clássica e salva)', () => {
    for (let seed = 1; seed <= 6; seed++) {
      randomPlayout(battleshipEngine, { players: 2, variant: seed % 2 ? 'classica' : 'salva', seed });
    }
  });
});

describe('pedra, papel e tesoura', () => {
  test('regras', () => {
    expect(duel('pedra', 'tesoura')).toBe(1);
    expect(duel('papel', 'tesoura')).toBe(-1);
    expect(duel('spock', 'pedra')).toBe(1);
    expect(duel('lagarto', 'spock')).toBe(1);
  });
  test('escolha fica oculta até os dois jogarem', () => {
    const rng = seeded();
    let s = rpsEngine.init([A, B], '3', rng);
    s = rpsEngine.act(s, A, { type: 'choose', choice: 'pedra' }, rng);
    const vb = rpsEngine.view(s, B);
    expect(vb.chosen[A]).toBe(true);
    expect(vb.myChoice).toBeNull();
    expect(vb.rounds).toHaveLength(0);
    expect(JSON.stringify(vb).match(/pedra/g)).toHaveLength(1); // só na lista de opções
    expect(rpsEngine.activePlayers(s)).toEqual([B]);
    s = rpsEngine.act(s, B, { type: 'choose', choice: 'tesoura' }, rng);
    expect(s.score[A]).toBe(1);
  });
  test('partidas aleatórias terminam', () => {
    for (let seed = 1; seed <= 10; seed++) randomPlayout(rpsEngine, { players: 2, variant: 'lagarto', seed });
  });
});

describe('palavra secreta', () => {
  test('normaliza acentos', () => expect(normalize('Ação!')).toBe('acao'));
  test('marcação com letras repetidas', () => {
    expect(markGuess('arara', 'carta')).toEqual(['present', 'present', 'absent', 'absent', 'correct']);
    expect(markGuess('carta', 'carta').every((m) => m === 'correct')).toBe(true);
  });
  test('oponente vê só as cores', () => {
    const rng = seeded();
    let s = wordDuelEngine.init([A, B], '1', rng);
    s = wordDuelEngine.act(s, A, { type: 'guess', word: 'zebra' }, rng);
    const vb = wordDuelEngine.view(s, B);
    expect(JSON.stringify(vb)).not.toContain('zebra');
    expect(vb.othersMarks[A]).toHaveLength(1);
    expect(JSON.stringify(vb)).not.toContain(s.words[0] as string);
  });
  test('quem acerta em menos tentativas pontua', () => {
    const rng = seeded();
    let s = wordDuelEngine.init([A, B], '1', rng);
    const secret = s.words[0] as string;
    s = wordDuelEngine.act(s, A, { type: 'guess', word: secret }, rng);
    s = wordDuelEngine.act(s, B, { type: 'guess', word: 'zzzzz' }, rng);
    s = wordDuelEngine.act(s, B, { type: 'guess', word: secret }, rng);
    expect(wordDuelEngine.result(s)).toEqual({ winners: [A] });
  });
  test('partidas aleatórias terminam', () => {
    for (let seed = 1; seed <= 10; seed++) randomPlayout(wordDuelEngine, { players: 3, variant: '3', seed });
  });
});

describe('stop', () => {
  test('pontuação: única 10, repetida 5, letra errada 0, invalidada pela maioria 0', () => {
    const rng = seeded();
    let s = stopEngine.init([A, B, C], '3', rng);
    s = { ...s, letters: ['B', 'C', 'D'] };
    s = stopEngine.act(s, A, { type: 'submit', answers: ['Bruno', 'Bahia', 'baleia', 'xx'] }, rng);
    s = stopEngine.act(s, B, { type: 'submit', answers: ['Beatriz', 'Bahia', 'bode'] }, rng);
    s = stopEngine.act(s, C, { type: 'submit', answers: ['Bia', 'Brasil', 'bbbb'] }, rng);
    expect(s.phase).toBe('review');
    s = stopEngine.act(s, A, { type: 'review', invalid: [{ player: C, category: 2 }] }, rng);
    s = stopEngine.act(s, B, { type: 'review', invalid: [{ player: C, category: 2 }] }, rng);
    const pts = scoreRound({ ...s, reviewed: { ...s.reviewed, [C]: true } });
    expect(pts[A]?.slice(0, 4)).toEqual([10, 5, 10, 0]);
    expect(pts[B]?.slice(0, 3)).toEqual([10, 5, 10]);
    expect(pts[C]?.slice(0, 3)).toEqual([10, 10, 0]);
  });
  test('respostas ficam ocultas até todos enviarem', () => {
    const rng = seeded();
    let s = stopEngine.init([A, B], '3', rng);
    s = stopEngine.act(s, A, { type: 'submit', answers: ['segredo'] }, rng);
    expect(JSON.stringify(stopEngine.view(s, B))).not.toContain('segredo');
  });
  test('partidas aleatórias terminam', () => {
    for (let seed = 1; seed <= 5; seed++) randomPlayout(stopEngine, { players: 4, variant: '5', seed });
  });
});
