import { describe, expect, test } from 'bun:test';
import { assignSeats, RING_SLOTS, seatSlots, TEAM_SLOTS } from './seat-layout';

const players = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}` }));

describe('assentos da mesa', () => {
  test('o jogador local fica sempre no canto inferior esquerdo', () => {
    for (let n = 2; n <= 12; n++) {
      expect(seatSlots(n)[0]).toBe('bl');
      const seats = assignSeats(players(n), 'p1');
      expect(seats[0]).toEqual({ playerId: 'p1', slot: 'bl' });
    }
  });

  test('2 jogadores: adversário no canto superior direito', () => {
    expect(seatSlots(2)).toEqual(['bl', 'tr']);
  });

  test('3 jogadores: adversários no superior e inferior direitos', () => {
    expect(seatSlots(3)).toEqual(['bl', 'tr', 'br']);
  });

  test('4 jogadores: um em cada canto', () => {
    expect(seatSlots(4)).toEqual(['bl', 'tr', 'br', 'tl']);
  });

  test('cada assento é único e existe na volta da mesa', () => {
    for (let n = 2; n <= 16; n++) {
      const slots = seatSlots(n);
      expect(slots).toHaveLength(n);
      expect(new Set(slots).size).toBe(n);
      for (const s of slots) expect(RING_SLOTS).toContain(s);
    }
  });

  test('5+ jogadores não ocupam a faixa inferior central (mão do dono)', () => {
    for (let n = 5; n <= 12; n++) {
      const slots = seatSlots(n);
      if (slots.includes('bm')) expect(n).toBeGreaterThanOrEqual(8);
      expect(slots.filter((s) => s === 'b25' || s === 'b75').length).toBeLessThanOrEqual(2);
    }
  });

  test('duplas: minha equipe à esquerda, adversária à direita', () => {
    const teamOf = (id: string) => Number(id.slice(1)) % 2;
    const seats = assignSeats(players(4), 'p0', teamOf);
    expect(seats).toEqual([
      { playerId: 'p0', slot: 'bl' },
      { playerId: 'p2', slot: 'tl' },
      { playerId: 'p1', slot: 'tr' },
      { playerId: 'p3', slot: 'br' },
    ]);
    expect(
      TEAM_SLOTS.mine.every((s) => s.startsWith('b') || s.startsWith('l') || s.startsWith('t')),
    ).toBe(true);
    expect(
      TEAM_SLOTS.theirs.every((s) => s.startsWith('t') || s.startsWith('b') || s.startsWith('r')),
    ).toBe(true);
  });

  test('sem duplas a ordem dos outros jogadores segue a sala (sentido horário)', () => {
    const seats = assignSeats(players(3), 'p0');
    expect(seats).toEqual([
      { playerId: 'p0', slot: 'bl' },
      { playerId: 'p1', slot: 'tr' },
      { playerId: 'p2', slot: 'br' },
    ]);
  });

  test('sala sem o jogador local cai na distribuição por ordem', () => {
    const seats = assignSeats(players(2), 'zz');
    expect(seats).toEqual([
      { playerId: 'p0', slot: 'bl' },
      { playerId: 'p1', slot: 'tr' },
    ]);
  });

  test('duplas com equipe de 3 pessoas usa a coluna esquerda inteira', () => {
    const teamOf = (id: string) => (id === 'p0' || id === 'p2' || id === 'p4' ? 0 : 1);
    const seats = assignSeats(players(6), 'p0', teamOf);
    expect(
      seats
        .filter((s) => s.playerId === 'p0' || s.playerId === 'p2' || s.playerId === 'p4')
        .map((s) => s.slot),
    ).toEqual(['bl', 'tl', 'lm']);
    expect(
      seats
        .filter((s) => s.playerId === 'p1' || s.playerId === 'p3' || s.playerId === 'p5')
        .map((s) => s.slot),
    ).toEqual(['tr', 'br', 'rm']);
  });
});
