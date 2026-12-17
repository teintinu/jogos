import type { Card } from './cards.ts';

/** Ações que o cliente pode enviar em `POST /api/rooms/:id/hidden/action`. */
export type TrucoAction =
  | { type: 'play'; cardIndex: number }
  | { type: 'truco' }
  | { type: 'accept' }
  | { type: 'fold' };

export interface TrucoPlayedCard {
  playerId: string;
  card: Card;
}

/**
 * Visão FILTRADA que o servidor envia para cada jogador.
 * Nunca contém a mão do oponente — apenas a quantidade de cartas.
 */
export interface TrucoView {
  me: string;
  opponent: string;
  myHand: Card[];
  opponentCardCount: number;
  vira: Card;
  table: TrucoPlayedCard[];
  /** Última vaza concluída (para o jogador ver a carta que fechou a vaza). */
  lastTrick: TrucoPlayedCard[];
  /** Vencedor de cada vaza já concluída na mão atual (null = empate/cangou). */
  trickWinners: (string | null)[];
  score: Record<string, number>;
  handValue: number;
  /** Pedido de truco pendente aguardando resposta. */
  pendingRaise: { by: string; value: number } | null;
  currentPlayerId: string | null;
  handNumber: number;
  winnerId: string | null;
  log: string[];
}
