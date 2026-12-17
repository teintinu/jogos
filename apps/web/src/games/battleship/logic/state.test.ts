import { describe, expect, test } from 'bun:test';
import { canPlace } from './state';

describe('batalha naval (cliente)', () => {
  test('impede sobreposição e borda', () => {
    expect(canPlace([], { row: 0, col: 6, len: 5, dir: 'h' })).toBe(false);
    expect(canPlace([{ row: 0, col: 0, len: 5, dir: 'h' }], { row: 0, col: 2, len: 3, dir: 'v' })).toBe(false);
    expect(canPlace([{ row: 0, col: 0, len: 5, dir: 'h' }], { row: 1, col: 2, len: 3, dir: 'v' })).toBe(true);
  });
});
