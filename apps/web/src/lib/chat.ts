import type { ChatMessage, GameId } from '@jogos/shared';
import { useEffect, useSyncExternalStore } from 'react';
import { api } from './api';

/**
 * Chat em memória (não precisa sobreviver offline). Alimentado por HTTP (histórico) e por WS
 * (sala aberta e Dashboard — este entrega mensagens de QUALQUER sala do jogador).
 *
 * Também guarda o estado da conversa flutuante: qual sala está com a conversa aberta e quantas
 * mensagens não lidas há em cada sala (o contador do botão soma todas).
 */
const store = new Map<string, ChatMessage[]>();
const unread = new Map<string, { count: number; gameId?: GameId }>();
const counted = new Set<number>(); // mesma mensagem chega pelo WS da sala E do Dashboard
let openRoom: string | null = null;
let meId: string | null = null;

export interface ChatUi {
  /** Sala cuja conversa está aberta (null = fechada). */
  openRoom: string | null;
  /** Não lidas por sala, mais recentes primeiro. */
  unread: { roomId: string; count: number; gameId?: GameId }[];
  total: number;
}

let ui: ChatUi = { openRoom: null, unread: [], total: 0 };
const listeners = new Set<() => void>();
const EMPTY: ChatMessage[] = [];

function emit() {
  const list = [...unread.entries()].map(([roomId, u]) => ({ roomId, ...u })).reverse();
  ui = { openRoom, unread: list, total: list.reduce((n, u) => n + u.count, 0) };
  for (const l of listeners) l();
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export function setChatPlayer(id: string) {
  meId = id;
}

/** Histórico (não conta como não lido). */
export function addChatMessages(roomId: string, msgs: ChatMessage[]) {
  if (!msgs.length) return;
  const prev = store.get(roomId) ?? [];
  const ids = new Set(prev.map((m) => m.id));
  const fresh = msgs.filter((m) => !ids.has(m.id));
  if (!fresh.length) return;
  for (const m of fresh) counted.add(m.id);
  store.set(roomId, [...prev, ...fresh].sort((a, b) => a.id - b.id).slice(-300));
  emit();
}

/** Mensagem chegando ao vivo: conta como não lida se a conversa daquela sala não estiver aberta. */
export function receiveChat(message: ChatMessage, gameId?: GameId) {
  const isNew = !counted.has(message.id);
  const viewing = openRoom === message.roomId && document.visibilityState === 'visible';
  addChatMessages(message.roomId, [message]);
  if (!isNew || message.playerId === meId || viewing) return;
  const u = unread.get(message.roomId);
  unread.delete(message.roomId); // reinsere no fim = mais recente
  unread.set(message.roomId, { count: (u?.count ?? 0) + 1, gameId: gameId ?? u?.gameId });
  emit();
}

export function openChat(roomId: string) {
  openRoom = roomId;
  unread.delete(roomId);
  emit();
}

export function closeChat() {
  if (openRoom === null) return;
  openRoom = null;
  emit();
}

export function useChatUi(): ChatUi {
  return useSyncExternalStore(subscribe, () => ui);
}

export function useChat(roomId: string | null): ChatMessage[] {
  useEffect(() => {
    if (!roomId) return;
    const last = store.get(roomId)?.at(-1)?.id ?? 0;
    api
      .listChat(roomId, last)
      .then((msgs) => addChatMessages(roomId, msgs))
      .catch(() => {});
  }, [roomId]);
  return useSyncExternalStore(subscribe, () => (roomId ? (store.get(roomId) ?? EMPTY) : EMPTY));
}

export async function sendChat(roomId: string, text: string) {
  const msg = await api.postChat(roomId, text);
  addChatMessages(roomId, [msg]);
}
