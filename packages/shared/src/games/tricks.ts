import type { Card, Suit } from '../cards.ts';

/** Tipos de ação/visão: Copas, Sueca, Bisca e Escopa. */

export interface PlayedCard {
  playerId: string;
  card: Card;
}

/** Campos comuns às visões de jogos de vaza. */
export interface TrickViewBase {
  me: string;
  players: string[];
  hand: Card[];
  handCounts: Record<string, number>;
  trick: PlayedCard[];
  lastTrick: { cards: PlayedCard[]; winner: string } | null;
  turn: string | null;
  /** índices de cartas da minha mão que posso jogar agora */
  playable: number[];
  log: string[];
}

/* ------------------------------------------------------------------ Copas */

export type HeartsAction = { type: 'pass'; cards: number[] } | { type: 'play'; card: number };

export interface HeartsView extends TrickViewBase {
  phase: 'pass' | 'play' | 'over';
  /** direção da troca nesta mão */
  passDir: 'esquerda' | 'direita' | 'frente' | 'nenhuma';
  passed: Record<string, boolean>;
  received: Card[];
  heartsBroken: boolean;
  /** pontos desta mão (cartas já ganhas) */
  handPoints: Record<string, number>;
  scores: Record<string, number>;
  target: number;
  handNumber: number;
}

/* ------------------------------------------------------------------ Sueca e Bisca */

export type SuecaAction = { type: 'play'; card: number };
export type BiscaAction = { type: 'play'; card: number };

export interface SuecaView extends TrickViewBase {
  trump: Card;
  trumpHolder: string;
  /** pontos de cartas por dupla nesta mão (0 = assentos 1 e 3; 1 = assentos 2 e 4) */
  handPoints: [number, number];
  /** vitórias ("bandeiras") por dupla */
  games: [number, number];
  target: number;
  handNumber: number;
  over: boolean;
}

export interface BiscaView extends TrickViewBase {
  trump: Card;
  trumpSuit: Suit;
  deckCount: number;
  handPoints: number[];
  wins: number[];
  /** 2 jogadores: cada um é sua equipe; 4: duplas */
  teams: number;
  target: number;
  over: boolean;
}

/* ------------------------------------------------------------------ Escopa */

export type EscopaAction = { type: 'play'; card: number; capture: number[] };

export interface EscopaView {
  me: string;
  players: string[];
  hand: Card[];
  handCounts: Record<string, number>;
  table: Card[];
  deckCount: number;
  turn: string | null;
  /** cartas capturadas por equipe nesta mão, escovas por equipe */
  captured: number[];
  escovas: number[];
  scores: number[];
  teams: number;
  target: number;
  lastPlay: { playerId: string; card: Card; captured: Card[]; escova: boolean } | null;
  lastHandSummary: string[] | null;
  over: boolean;
  log: string[];
}
