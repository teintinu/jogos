/** Tipos de ação/visão: Gamão, Ludo e Patentes. */

/* ------------------------------------------------------------------ Gamão */

/** `from`: 'bar' ou ponto absoluto 1–24. `die`: valor do dado usado. */
export type BackgammonAction = { type: 'move'; from: number | 'bar'; die: number };

export interface BackgammonView {
  me: string;
  /** meu assento: 0 move de 24 → 1 (casa 1–6); 1 move de 1 → 24 (casa 19–24) */
  seat: 0 | 1;
  /** índice 1..24: >0 peças do assento 0, <0 do assento 1 */
  points: number[];
  bar: [number, number];
  off: [number, number];
  turn: string | null;
  dice: number[];
  remaining: number[];
  /** lances legais agora (para quem está na vez) */
  legal: { from: number | 'bar'; die: number; to: number | 'off' }[];
  winnerId: string | null;
  log: string[];
}

/* ------------------------------------------------------------------ Ludo */

export type LudoAction = { type: 'move'; token: number };

export interface LudoView {
  me: string;
  players: string[];
  /** cor/assento de cada jogador no tabuleiro (0–3) */
  colors: Record<string, number>;
  /** progresso de cada peão: -1 = base, 0–50 trilha, 51–55 corredor, 56 = chegou */
  tokens: Record<string, number[]>;
  turn: string | null;
  die: number | null;
  /** peões que posso mover agora */
  movable: number[];
  sixes: number;
  winnerId: string | null;
  log: string[];
}

/* ------------------------------------------------------------------ Patentes */

/** Códigos: F bandeira, B bomba, 1 espião, 2 batedor, 3 sapador, 4–10 patentes. */
export type RankCode = 'F' | 'B' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '10';

export const RANKS_ARMY: Record<RankCode, number> = {
  F: 1,
  B: 3,
  '1': 1,
  '2': 4,
  '3': 3,
  '4': 2,
  '5': 2,
  '6': 1,
  '7': 1,
  '8': 1,
  '10': 1,
};

export const RANK_NAMES: Record<RankCode, string> = {
  F: 'Bandeira',
  B: 'Bomba',
  '1': 'Espião',
  '2': 'Batedor',
  '3': 'Sapador',
  '4': 'Sargento',
  '5': 'Tenente',
  '6': 'Capitão',
  '7': 'Major',
  '8': 'Coronel',
  '10': 'Marechal',
};

export const RANKS_SIZE = 8;
/** lagos (casas intransponíveis) */
export const RANKS_LAKES = [26, 34, 29, 37];

export type RanksAction =
  /** 24 casas das minhas 3 fileiras (mais próxima do centro → fundo, esquerda → direita); 20 peças e 4 vazias */
  | { type: 'setup'; layout: (RankCode | null)[] }
  | { type: 'random' }
  | { type: 'move'; from: number; to: number };

export interface RanksPieceView {
  owner: 'me' | 'enemy';
  /** sempre presente nas minhas; nas inimigas só se revelada */
  rank: RankCode | null;
  revealed: boolean;
}

export interface RanksView {
  me: string;
  seat: 0 | 1;
  phase: 'setup' | 'play' | 'over';
  ready: Record<string, boolean>;
  board: (RanksPieceView | null)[];
  turn: string | null;
  lastBattle: { at: number; attacker: RankCode; defender: RankCode; result: 'attacker' | 'defender' | 'both' } | null;
  lastMove: { from: number; to: number } | null;
  captured: { mine: RankCode[]; theirs: RankCode[] };
  winnerId: string | null;
  log: string[];
}
