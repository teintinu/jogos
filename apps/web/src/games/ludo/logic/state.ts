/** Estado autoritativo no servidor (dado honesto). Geometria do tabuleiro 15×15. */
export type RC = [number, number];

/** 52 casas da trilha a partir da saída da cor 0 (vermelha). */
export const PATH0: RC[] = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7], [0, 8],
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14], [8, 14],
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0], [6, 0],
];
export const HOME0: RC[] = [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]];
export const BASE0: RC[] = [[2, 2], [2, 3], [3, 2], [3, 3]];

export const rotate = ([r, c]: RC, k: number): RC => {
  let out: RC = [r, c];
  for (let i = 0; i < k; i++) out = [out[1], 14 - out[0]];
  return out;
};

export const COLOR_HEX = ['#dc2626', '#16a34a', '#eab308', '#2563eb'];
export const COLOR_NAME = ['vermelho', 'verde', 'amarelo', 'azul'];

/** Casa (linha, coluna) de um peão: progresso -1 base, 0–50 trilha, 51–55 corredor, 56 centro. */
export function tokenCell(color: number, progress: number, token: number): RC {
  if (progress < 0) return rotate(BASE0[token] as RC, color);
  if (progress <= 50) return PATH0[(color * 13 + progress) % 52] as RC;
  if (progress <= 55) return rotate(HOME0[progress - 51] as RC, color);
  return [7, 7];
}

export const SAFE_CELLS: RC[] = [0, 8, 13, 21, 26, 34, 39, 47].map((i) => PATH0[i] as RC);
