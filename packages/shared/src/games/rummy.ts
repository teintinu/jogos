import type { Card } from '../cards.ts';

/** Tipos de ação/visão: Buraco e Tranca (motor "rummy" compartilhado). */

export type RummyAction =
  | { type: 'draw'; from: 'deck' | 'discard' }
  | { type: 'meld'; cards: number[] }
  | { type: 'add'; game: number; cards: number[] }
  | { type: 'discard'; card: number };

export interface RummyGame {
  cards: Card[];
  /** canastra: 7+ cartas */
  canastra: boolean;
  /** sem curinga */
  clean: boolean;
}

export interface RummyView {
  me: string;
  players: string[];
  /** número de equipes (2 jogadores = 2 equipes individuais; 4 = duplas) */
  teams: number;
  myTeam: number;
  hand: Card[];
  handCounts: Record<string, number>;
  games: RummyGame[][];
  discard: Card[];
  deckCount: number;
  mortoTaken: boolean[];
  mortosLeft: number;
  /** Tranca: 3 vermelhos baixados por equipe */
  redThrees: number[];
  turn: string | null;
  phase: 'draw' | 'play' | 'over';
  /** carta do lixo que precisa ser usada antes de descartar */
  mustUse: Card | null;
  /** Tranca: lixo trancado por 3 preto */
  discardLocked: boolean;
  canGoOut: boolean;
  scores: number[];
  handNumber: number;
  target: number;
  lastHandSummary: string[] | null;
  log: string[];
}
