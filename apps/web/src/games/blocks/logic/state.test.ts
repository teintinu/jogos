import { describe, expect, test } from 'bun:test';
import { blocksStatus, blocksVisibleCells, PIECE_COLOR } from './state';

describe('torre de blocos — helpers', () => {
  test('células visíveis juntam tabuleiro e peça', () => {
    const cells = blocksVisibleCells(4, ['0100', '0000'], [[0, 1]]);
    expect(cells.has(1)).toBe(true);
    expect(cells.has(4)).toBe(true);
    expect(cells.size).toBe(2);
  });
  test('status mostra linhas, meta e topout', () => {
    const base = { board: [], piece: null, lines: 1, toppedOut: false, finished: false };
    expect(blocksStatus(base, 2)).toBe('1/2 linhas');
    expect(blocksStatus({ ...base, lines: 2, finished: true }, 2)).toBe('2/2 linhas · meta!');
    expect(blocksStatus({ ...base, toppedOut: true }, 2)).toBe('1/2 linhas · topou');
    expect(blocksStatus(undefined, 2)).toBe('—');
  });
  test('cada peça tem cor própria', () => {
    expect(new Set(Object.values(PIECE_COLOR)).size).toBe(7);
  });
});
