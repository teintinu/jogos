import type { PerfectGame } from '../../perfect';

/**
 * Pontos e Caixinhas com n×n caixas.
 * Linhas horizontais: índices 0..(n+1)*n-1   (linha r, coluna c → r*n + c)
 * Linhas verticais:   H + r*(n+1) + c       (r em 0..n-1, c em 0..n)
 */
export interface DotsMove {
  line: number;
}
export interface DotsState {
  n: number;
  lines: (number | null)[];
  /** dono de cada caixa (assento) */
  boxes: (number | null)[];
  turn: number;
  score: [number, number];
}

export const hCount = (n: number) => (n + 1) * n;
export const hIndex = (n: number, r: number, c: number) => r * n + c;
export const vIndex = (n: number, r: number, c: number) => hCount(n) + r * (n + 1) + c;

/** Linhas que formam a caixa (r,c): topo, base, esquerda, direita. */
export function boxLines(n: number, r: number, c: number): number[] {
  return [hIndex(n, r, c), hIndex(n, r + 1, c), vIndex(n, r, c), vIndex(n, r, c + 1)];
}

/** Caixas adjacentes a uma linha. */
function boxesOfLine(n: number, line: number): [number, number][] {
  const H = hCount(n);
  if (line < H) {
    const r = Math.floor(line / n);
    const c = line % n;
    return (
      [
        [r - 1, c],
        [r, c],
      ] as [number, number][]
    ).filter(([br]) => br >= 0 && br < n);
  }
  const k = line - H;
  const r = Math.floor(k / (n + 1));
  const c = k % (n + 1);
  return (
    [
      [r, c - 1],
      [r, c],
    ] as [number, number][]
  ).filter(([, bc]) => bc >= 0 && bc < n);
}

export const dots: PerfectGame<DotsState, DotsMove> = {
  init(variant) {
    const n = Number(variant) || 3;
    return {
      n,
      lines: Array(hCount(n) + n * (n + 1)).fill(null),
      boxes: Array(n * n).fill(null),
      turn: 0,
      score: [0, 0],
    };
  },
  apply(s, move) {
    const { n } = s;
    if (!Number.isInteger(move.line) || move.line < 0 || move.line >= s.lines.length)
      throw new Error('Linha inválida');
    if (s.lines[move.line] !== null) throw new Error('Linha já marcada');
    const lines = [...s.lines];
    lines[move.line] = s.turn;
    const boxes = [...s.boxes];
    const score: [number, number] = [...s.score];
    let closed = 0;
    for (const [r, c] of boxesOfLine(n, move.line)) {
      if (boxLines(n, r, c).every((l) => lines[l] !== null)) {
        boxes[r * n + c] = s.turn;
        score[s.turn as 0 | 1] += 1;
        closed++;
      }
    }
    // Fechou caixa → joga de novo
    return { ...s, lines, boxes, score, turn: closed ? s.turn : 1 - s.turn };
  },
  toMove: (s) => s.turn,
  result(s) {
    if (s.lines.some((l) => l === null)) return undefined;
    const [a, b] = s.score;
    return { winner: a === b ? null : a > b ? 0 : 1 };
  },
  legalMoves(s) {
    const out: DotsMove[] = [];
    s.lines.forEach((l, i) => l === null && out.push({ line: i }));
    return out;
  },
};
