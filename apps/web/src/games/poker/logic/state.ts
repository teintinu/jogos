/**
 * Poker Texas Hold'em — ESQUELETO. Jogo de informação OCULTA:
 * o estado autoritativo (baralho, mãos) vive no servidor em
 * apps/server/src/games/poker/engine.ts (a criar, seguindo HiddenGameEngine).
 * Aqui ficam só os tipos da visão filtrada e helpers de UI.
 */
import type { Card } from '@jogos/shared';

export type PokerAction =
  | { type: 'fold' }
  | { type: 'check' }
  | { type: 'call' }
  | { type: 'raise'; amount: number };

export interface PokerView {
  me: string;
  myHole: Card[];
  board: Card[];
  pot: number;
  stacks: Record<string, number>;
  currentPlayerId: string | null;
}
