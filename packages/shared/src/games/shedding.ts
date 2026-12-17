import type { Card, ColorCard, ColorCardColor, Suit } from '../cards.ts';

/** Tipos de ação/visão: Quatro Cores, Mau Mau, Burro e Pife. */

/* ------------------------------------------------------------------ Quatro Cores / Mau Mau */

export type SheddingAction<W extends string> =
  /** `last`: grita "Última!"/"Mau!" ao ficar com 1 carta (senão leva penalidade). */
  | { type: 'play'; card: number; choose?: W; last?: boolean }
  | { type: 'draw' }
  | { type: 'pass' };

export type FourColorsAction = SheddingAction<ColorCardColor>;
export type MauMauAction = SheddingAction<Suit>;

export interface SheddingView<C, W extends string> {
  me: string;
  players: string[];
  hand: C[];
  handCounts: Record<string, number>;
  top: C;
  /** cor/naipe em vigor (após coringa/valete) */
  current: W;
  direction: 1 | -1;
  turn: string | null;
  /** cartas a comprar acumuladas contra o jogador da vez */
  pendingDraw: number;
  drewThisTurn: boolean;
  playable: number[];
  deckCount: number;
  winnerId: string | null;
  log: string[];
}

export type FourColorsView = SheddingView<ColorCard, ColorCardColor>;
export type MauMauView = SheddingView<Card, Suit>;

/* ------------------------------------------------------------------ Burro */

export type BurroAction = { type: 'play'; card: number } | { type: 'draw' } | { type: 'pass' };

export interface BurroView {
  me: string;
  players: string[];
  hand: Card[];
  handCounts: Record<string, number>;
  trick: { playerId: string; card: Card }[];
  leadSuit: Suit | null;
  turn: string | null;
  playable: number[];
  /** sem carta do naipe: precisa comprar (ou passar, se o monte acabou) */
  mustDraw: boolean;
  /** quem passou nesta rodada por não ter o naipe */
  passed: string[];
  deckCount: number;
  finished: string[];
  loser: string | null;
  log: string[];
}

/* ------------------------------------------------------------------ Pife */

export type PifeAction =
  | { type: 'draw'; from: 'deck' | 'discard' }
  | { type: 'discard'; card: number }
  /** bate: descarta `card` e as 9 restantes devem formar 3 jogos */
  | { type: 'knock'; card: number };

export interface PifeView {
  me: string;
  players: string[];
  hand: Card[];
  handCounts: Record<string, number>;
  discardTop: Card | null;
  deckCount: number;
  turn: string | null;
  phase: 'draw' | 'discard' | 'over';
  winnerId: string | null;
  /** jogos do vencedor (revelados no fim) */
  winningGroups: Card[][] | null;
  log: string[];
}
