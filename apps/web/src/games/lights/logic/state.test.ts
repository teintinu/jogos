import { describe, expect, test } from 'bun:test';
import { lightsOnCount, lightsStatus } from './state';

describe('caminho de luz — helpers', () => {
  test('conta casas acesas', () => {
    expect(lightsOnCount('1011')).toBe(3);
    expect(lightsOnCount('0000')).toBe(0);
  });
  test('status mostra toques ou conclusão', () => {
    expect(lightsStatus({ board: '1111', moves: 2, finished: false })).toBe('2 toque(s)');
    expect(lightsStatus({ board: '1111', moves: 2, finished: true })).toBe('aceso!');
    expect(lightsStatus(undefined)).toBe('—');
  });
});
