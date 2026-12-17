import { describe, expect, test } from 'bun:test';
import type { MirrorView } from '@jogos/shared';
import { mirrorCorrectCount, mirrorRoleLabel } from './state';

const base: MirrorView = {
  me: 'a',
  players: ['a', 'b'],
  size: 2,
  palette: [],
  current: [],
  target: null,
  ping: null,
  solved: false,
  guide: 'a',
  builder: 'b',
};

describe('espelho quebrado — helpers', () => {
  test('rótulo do papel', () => {
    expect(mirrorRoleLabel(base)).toContain('guia');
    expect(mirrorRoleLabel({ ...base, me: 'b' })).toContain('montador');
    expect(mirrorRoleLabel({ ...base, players: ['a'] })).toContain('sozinho');
  });
  test('conta casas já corretas', () => {
    expect(mirrorCorrectCount(['#a', '#b', '#c'], ['#a', '#x', '#c'])).toBe(2);
    expect(mirrorCorrectCount([], [])).toBe(0);
  });
});
