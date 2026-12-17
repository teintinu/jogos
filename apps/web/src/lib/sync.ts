import { matchViewStatus, type MoveOutcome, type MoveRecord, type Room } from '@jogos/shared';
import { db, type LocalMatch } from '../db';
import { ApiError, api, isNetworkError } from './api';

async function myId(): Promise<string | undefined> {
  return (await db.profile.get('me'))?.player.id;
}

/** Grava/atualiza a sala no IndexedDB, preservando hiddenView e marcando "não lido". */
export async function upsertRoom(
  room: Room,
  opts: { markUnread?: boolean; force?: boolean } = {},
) {
  const me = await myId();
  if (!me) return;
  await db.transaction('rw', db.matches, db.moves, db.outbox, async () => {
    const prev = await db.matches.get(room.id);
    // Revanche: nova partida na mesma sala → descarta jogadas/estado locais da anterior
    const newMatch = !!prev && (room.matchNumber ?? 1) > (prev.room.matchNumber ?? 1);
    if (newMatch) {
      await db.moves.where('roomId').equals(room.id).delete();
      await db.outbox.where('roomId').equals(room.id).delete();
    }
    // Ignora versões antigas (resposta HTTP atrasada após evento WS mais novo) e não
    // sobrescreve um estado otimista local mais avançado (jogada ainda na outbox).
    if (
      prev &&
      !opts.force &&
      !newMatch &&
      (prev.room.updatedAt > room.updatedAt || prev.room.turnNumber > room.turnNumber)
    )
      return;
    const viewStatus = matchViewStatus(room, me);
    const next: LocalMatch = {
      roomId: room.id,
      gameId: room.gameId,
      room,
      viewStatus,
      updatedAt: room.updatedAt,
      unread: opts.markUnread && prev?.viewStatus !== viewStatus ? 1 : (prev?.unread ?? 0),
      hiddenView: newMatch ? undefined : prev?.hiddenView,
    };
    await db.matches.put(next);
  });
}

export async function markRead(roomId: string) {
  await db.matches.update(roomId, { unread: 0 });
}

export async function saveHiddenView(roomId: string, view: unknown) {
  await db.matches.update(roomId, { hiddenView: view });
}

/** Busca todas as salas do jogador no servidor (ao abrir o app / voltar a ficar online). */
export async function refreshAllRooms() {
  const rooms = await api.listRooms();
  for (const r of rooms) await upsertRoom(r);
}

export async function refreshRoom(
  roomId: string,
  opts: { markUnread?: boolean; force?: boolean } = {},
) {
  const room = await api.getRoom(roomId);
  await upsertRoom(room, opts);
  return room;
}

/** Puxa jogadas novas (informação perfeita) a partir da última conhecida localmente. */
export async function pullMoves(roomId: string) {
  const local = await db.moves.where('roomId').equals(roomId).toArray();
  const lastTurn = local.reduce((max, m) => Math.max(max, m.turnNumber), 0);
  const moves = await api.listMoves(roomId, lastTurn);
  if (moves.length) await db.moves.bulkPut(moves);
}

/**
 * Aplica uma jogada localmente (otimista): grava a jogada e avança o estado de turno da sala.
 * Usado tanto por quem joga quanto ao receber jogada via WebRTC.
 */
export async function applyMoveLocally(move: MoveRecord, outcome: MoveOutcome) {
  await db.transaction('rw', db.moves, db.matches, db.profile, async () => {
    const exists = await db.moves.get([move.roomId, move.turnNumber]);
    if (!exists) await db.moves.put(move);
    const m = await db.matches.get(move.roomId);
    if (!m || m.room.turnNumber >= move.turnNumber) return;
    const room: Room =
      outcome.kind === 'next'
        ? {
            ...m.room,
            turnNumber: move.turnNumber,
            currentPlayerId: outcome.nextPlayerId,
            activePlayerIds: [outcome.nextPlayerId],
            turnDeadline: Date.now() + m.room.turnTimeoutSec * 1000,
          }
        : {
            ...m.room,
            turnNumber: move.turnNumber,
            status: 'finished',
            currentPlayerId: null,
            activePlayerIds: [],
            turnDeadline: null,
            winnerId: outcome.winnerId,
            winnerIds: outcome.winnerId ? [outcome.winnerId] : [],
            finishReason: outcome.reason ?? (outcome.winnerId ? 'normal' : 'draw'),
          };
    const me = (await db.profile.get('me'))?.player.id ?? '';
    await db.matches.put({ ...m, room, viewStatus: matchViewStatus(room, me) });
  });
}

/** Registra uma jogada: salva local → enfileira → tenta enviar. Funciona offline. */
export async function queueMove(move: MoveRecord, outcome: MoveOutcome) {
  await applyMoveLocally(move, outcome);
  await db.outbox.add({
    roomId: move.roomId,
    body: { turnNumber: move.turnNumber, move: move.move, outcome },
    createdAt: Date.now(),
    attempts: 0,
  });
  void flushOutbox();
}

let flushing = false;
/** Envia a fila de saída em ordem. Para no primeiro erro de rede (tenta de novo depois). */
export async function flushOutbox() {
  if (flushing || !navigator.onLine) return;
  flushing = true;
  try {
    const items = await db.outbox.orderBy('createdAt').toArray();
    for (const item of items) {
      try {
        const { room } = await api.submitMove(item.roomId, item.body);
        await db.outbox.delete(item.id as number);
        await upsertRoom(room);
      } catch (err) {
        if (isNetworkError(err)) break;
        if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
          // Conflito/rejeição: o servidor é a fonte da verdade → descarta e ressincroniza.
          console.warn('[sync] jogada rejeitada', err.message);
          await db.outbox.delete(item.id as number);
          await db.moves.delete([item.roomId, item.body.turnNumber]);
          await refreshRoom(item.roomId, { force: true }).catch(() => {});
          await pullMoves(item.roomId).catch(() => {});
        } else {
          await db.outbox.update(item.id as number, {
            attempts: item.attempts + 1,
            lastError: String(err),
          });
          break;
        }
      }
    }
  } finally {
    flushing = false;
  }
}

/** Liga os gatilhos de sincronização (online/foco/intervalo). Chamar uma vez no boot. */
export function startBackgroundSync() {
  const run = () => {
    void flushOutbox();
    void refreshAllRooms().catch(() => {});
  };
  window.addEventListener('online', run);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') run();
  });
  const t = setInterval(() => void flushOutbox(), 15_000);
  run();
  return () => {
    window.removeEventListener('online', run);
    clearInterval(t);
  };
}
