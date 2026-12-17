import type { MoveOutcome, MoveRecord, PlayerPublic, Room } from '@jogos/shared';
import type { ComponentType } from 'react';

/**
 * Contrato entre a casca (MatchScreen) e um módulo de jogo carregado dinamicamente.
 * O módulo NÃO conhece transporte (WebRTC/WS/HTTP/outbox) — só recebe estado e callbacks.
 */
export interface GameModuleProps {
  room: Room;
  me: PlayerPublic;
  /** true quando é a vez deste jogador e a sala está ativa. */
  isMyTurn: boolean;

  // ---- Informação perfeita ---------------------------------------------
  /** Jogadas em ordem de turno (fonte: IndexedDB). */
  moves: MoveRecord[];
  /**
   * Registra a jogada. A casca salva localmente, envia por P2P (se síncrono) e enfileira para
   * o servidor. O módulo calcula e informa o outcome (próximo jogador ou fim de jogo).
   */
  submitMove: (move: unknown, outcome: MoveOutcome) => void;

  // ---- Informação oculta -----------------------------------------------
  /** Visão filtrada enviada pelo servidor (null para jogos de informação perfeita). */
  hiddenView: unknown | null;
  /** Envia uma ação ao engine do servidor. Lança erro com a mensagem da regra violada. */
  sendAction: (action: unknown) => Promise<void>;
}

export type GameModule = ComponentType<GameModuleProps>;
