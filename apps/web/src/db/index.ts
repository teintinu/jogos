import type {
  GameId,
  MatchViewStatus,
  MoveRecord,
  PlayerPublic,
  Room,
  SubmitMoveBody,
} from '@jogos/shared';
import Dexie, { type EntityTable, type Table } from 'dexie';

/**
 * Banco local (IndexedDB) — fonte de verdade da UI (offline-first).
 * O servidor é sincronizado em segundo plano (ver lib/sync.ts).
 *
 * Regra de evolução: nunca altere uma versão existente; adicione `this.version(N+1)`.
 */

export interface Profile {
  key: 'me';
  player: PlayerPublic;
  token: string;
  pushEnabled?: boolean;
}

/** Uma partida do ponto de vista deste dispositivo. Agrupa o estado de QUALQUER jogo. */
export interface LocalMatch {
  roomId: string;
  gameId: GameId;
  room: Room;
  viewStatus: MatchViewStatus;
  updatedAt: number;
  /** true quando chegou novidade e o usuário ainda não abriu a partida. */
  unread: 0 | 1;
  /** Visão filtrada (jogos de informação oculta) — o servidor nunca manda o estado completo. */
  hiddenView?: unknown;
}

export type LocalMove = MoveRecord;

/** Fila de saída: jogadas feitas offline aguardando envio ao servidor. */
export interface OutboxItem {
  id?: number;
  roomId: string;
  body: SubmitMoveBody;
  createdAt: number;
  attempts: number;
  lastError?: string;
}

export class JogosDB extends Dexie {
  profile!: EntityTable<Profile, 'key'>;
  matches!: EntityTable<LocalMatch, 'roomId'>;
  moves!: Table<LocalMove, [string, number]>;
  outbox!: EntityTable<OutboxItem, 'id'>;

  constructor() {
    super('jogos');
    this.version(1).stores({
      profile: 'key',
      matches: 'roomId, viewStatus, gameId, updatedAt, unread',
      moves: '[roomId+turnNumber], roomId',
      outbox: '++id, roomId, createdAt',
    });
  }
}

export const db = new JogosDB();
