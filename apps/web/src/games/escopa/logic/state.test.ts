import { describe, expect, test } from 'bun:test';
import { escopaValue, hasCombo } from './state';

describe('escopa (cliente)', () => {
  test('valores e combinação', () => {
    expect(escopaValue({ rank: 'Q', suit: 'ouros' })).toBe(9);
    expect(
      hasCombo(
        [
          { rank: '7', suit: 'ouros' },
          { rank: '3', suit: 'paus' },
        ],
        10,
      ),
    ).toBe(true);
    expect(hasCombo([{ rank: '7', suit: 'ouros' }], 10)).toBe(false);
  });
});
