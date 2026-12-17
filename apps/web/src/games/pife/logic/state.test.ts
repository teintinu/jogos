import { describe, expect, test } from 'bun:test';
import type { Card } from '@jogos/shared';
import { canKnock } from './state';

const c = (rank: Card['rank'], suit: Card['suit']): Card => ({ rank, suit });

describe('pife (cliente)', () => {
  test('detecta mão batida', () => {
    expect(
      canKnock([
        c('7', 'ouros'),
        c('7', 'copas'),
        c('7', 'paus'),
        c('3', 'espadas'),
        c('4', 'espadas'),
        c('5', 'espadas'),
        c('Q', 'ouros'),
        c('K', 'ouros'),
        c('A', 'ouros'),
      ]),
    ).toBe(true);
  });
});
