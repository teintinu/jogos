import { describe, expect, test } from 'bun:test';
import { randomPerfectPlayout } from '../../perfect';
import {
  type ChessMove,
  type ChessState,
  chess,
  illegalReason,
  initialBoard,
  legalRaw,
  SNAIL_START,
  snailStep,
  sq,
} from './state';

const play = (variant: string, moves: [string, string, ChessMove['promotion']?][]) => {
  let s = chess.init(variant);
  for (const [from, to, promotion] of moves) s = chess.apply(s, { from, to, promotion }, variant);
  return s;
};

/** Perft clássico da posição inicial. */
function perft(s: ChessState, depth: number): number {
  if (depth === 0) return 1;
  let n = 0;
  for (const m of chess.legalMoves(s, 'standard'))
    n += perft(chess.apply(s, m, 'standard'), depth - 1);
  return n;
}

describe('xadrez', () => {
  test('perft da posição inicial (1–3)', () => {
    const s = chess.init('standard');
    expect(perft(s, 1)).toBe(20);
    expect(perft(s, 2)).toBe(400);
    expect(perft(s, 3)).toBe(8902);
  });

  test('mate do pastor', () => {
    const s = play('standard', [
      ['e2', 'e4'],
      ['e7', 'e5'],
      ['d1', 'h5'],
      ['b8', 'c6'],
      ['f1', 'c4'],
      ['g8', 'f6'],
      ['h5', 'f7'],
    ]);
    expect(s.end).toEqual({ winner: 0, reason: 'checkmate' });
    expect(s.san.at(-1)).toBe('Qxf7#');
  });

  test('roque e en passant', () => {
    let s = play('standard', [
      ['e2', 'e4'],
      ['a7', 'a6'],
      ['e4', 'e5'],
      ['d7', 'd5'],
    ]);
    s = chess.apply(s, { from: 'e5', to: 'd6' }, 'standard');
    expect(s.board[sq('d5')]).toBeNull();
    s = play('standard', [
      ['e2', 'e4'],
      ['e7', 'e5'],
      ['g1', 'f3'],
      ['b8', 'c6'],
      ['f1', 'c4'],
      ['g8', 'f6'],
      ['e1', 'g1'],
    ]);
    expect(s.board[sq('g1')]).toBe('wK');
    expect(s.board[sq('f1')]).toBe('wR');
    expect(s.san.at(-1)).toBe('O-O');
  });

  test('promoção', () => {
    let s = chess.init('standard');
    s = { ...s, board: Array(64).fill(null) };
    s.board[sq('a7')] = 'wP';
    s.board[sq('e1')] = 'wK';
    s.board[sq('h8')] = 'bK';
    s = chess.apply(s, { from: 'a7', to: 'a8', promotion: 'n' }, 'standard');
    expect(s.board[sq('a8')]).toBe('wN');
  });

  test('partidas aleatórias terminam', () => {
    for (let seed = 1; seed < 6; seed++) randomPerfectPlayout(chess, 'standard', seed, 3000);
  });
});

describe('xadrez — variante Caracol', () => {
  test('caracol começa em d5 e bloqueia a casa', () => {
    const s = chess.init('snail');
    expect(s.snail).toBe(SNAIL_START);
    const s2 = play('snail', [
      ['d2', 'd4'],
      ['e7', 'e6'],
    ]);
    // peão em d4 não pode avançar para a casa do caracol se ele estiver lá
    expect(legalRaw(s2).every((m) => m.to !== s2.snail)).toBe(true);
  });

  test('após cada lance, anda 1 casa em direção ao rei de quem jogou', () => {
    const s0 = chess.init('snail');
    const s1 = chess.apply(s0, { from: 'e2', to: 'e4' }, 'snail'); // perseguindo o rei branco (e1)
    const d = (a: number, b: number) =>
      Math.max(Math.abs(Math.floor(a / 8) - Math.floor(b / 8)), Math.abs((a % 8) - (b % 8)));
    expect(d(s1.snail as number, SNAIL_START)).toBe(1);
    expect(d(s1.snail as number, sq('e1'))).toBeLessThan(d(SNAIL_START, sq('e1')));
    const s2 = chess.apply(s1, { from: 'e7', to: 'e5' }, 'snail'); // agora persegue o rei preto
    expect(d(s2.snail as number, sq('e8'))).toBeLessThan(d(s1.snail as number, sq('e8')));
  });

  test('BFS contorna peças', () => {
    const board = initialBoard();
    // caracol em d3, rei em e1 cercado por peças: precisa contornar pela fileira 3
    const step = snailStep(board, sq('d3'), sq('e1'));
    expect(board[step]).toBeNull();
  });

  test('caracol pisando no rei faz o dono perder', () => {
    let s = chess.init('snail');
    s = { ...s, board: Array(64).fill(null), snail: sq('e3') };
    s.board[sq('e1')] = 'wK';
    s.board[sq('h8')] = 'bK';
    s.board[sq('a2')] = 'wP';
    // brancas movem o rei para perto do caracol → ele pisa
    s = chess.apply(s, { from: 'e1', to: 'e2' }, 'snail');
    expect(s.end).toEqual({ winner: 1, reason: 'snail' });
  });

  test('partidas aleatórias terminam', () => {
    for (let seed = 1; seed < 8; seed++) randomPerfectPlayout(chess, 'snail', seed, 3000);
  });
});

describe('xadrez — motivo do lance proibido (aviso ao jogador)', () => {
  test('peça que não se move assim, casa com peça própria, peça do adversário', () => {
    const s = chess.init('standard');
    expect(illegalReason(s, 'e2', 'e5')).toBe('O peão não se move assim');
    expect(illegalReason(s, 'b1', 'b3')).toBe('O cavalo não se move assim');
    expect(illegalReason(s, 'e1', 'e2')).toBe('Essa casa já tem uma peça sua');
    expect(illegalReason(s, 'e7', 'e5')).toBe('Escolha uma das suas peças');
  });

  test('em xeque: lance que não salva o rei', () => {
    const s = play('standard', [
      ['e2', 'e4'],
      ['f7', 'f5'],
      ['d1', 'h5'],
    ]);
    expect(illegalReason(s, 'e7', 'e6')).toBe('Você está em xeque: esse lance não salva o rei');
    expect(() => chess.apply(s, { from: 'e7', to: 'e6' }, 'standard')).toThrow();
  });

  test('peça cravada: lance deixaria o rei em xeque', () => {
    const s = play('standard', [
      ['e2', 'e4'],
      ['e7', 'e5'],
      ['d1', 'e2'],
      ['d8', 'e7'],
      ['e2', 'b5'],
      ['e7', 'b4'],
    ]);
    // brancas: peão d2 cravado pela dama em b4 (b4–c3–d2–e1)
    expect(illegalReason(s, 'd2', 'd3')).toBe('Esse lance deixaria seu rei em xeque');
  });

  test('caracol bloqueia a casa', () => {
    const s = play('snail', [['e2', 'e4']]);
    if (s.snail === null) throw new Error('sem caracol');
    // põe uma torre preta de frente para a casa do caracol (mesma coluna, caminho livre)
    const board = [...s.board];
    const col = s.snail % 8;
    const above = s.snail - 8; // casa logo acima do caracol (linha 6)
    board[above] = 'bR';
    const s2: typeof s = { ...s, board };
    const from = 'abcdefgh'[col] + String(8 - Math.floor(above / 8));
    const to = 'abcdefgh'[col] + String(8 - Math.floor(s.snail / 8));
    expect(sq(to)).toBe(s.snail);
    expect(illegalReason(s2, from, to)).toContain('caracol');
  });
});
