import { describe, expect, test } from 'bun:test';
import { diffFoundSet, diffStatus } from './state';

describe('diferenças — helpers', () => {
  test('conjunto de diferenças encontradas', () => {
    expect([...diffFoundSet([1, 4, 4])].sort()).toEqual([1, 4]);
    expect(diffFoundSet([]).size).toBe(0);
  });
  test('status mostra encontradas e erros', () => {
    expect(diffStatus(2, 5, 0)).toBe('2/5 diferenças');
    expect(diffStatus(2, 5, 3)).toBe('2/5 diferenças · 3 erro(s)');
  });
});
