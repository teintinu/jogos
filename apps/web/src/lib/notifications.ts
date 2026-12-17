import { type DashboardServerMessage, getCatalogEntry, type NotificationPayload } from '@jogos/shared';
import { useEffect, useState } from 'react';
import { db } from '../db';
import { api, wsUrl } from './api';
import { receiveChat } from './chat';
import { matchHref } from './router';
import { refreshRoom } from './sync';
import { showToast } from './toast';

export type SocketState = 'connecting' | 'open' | 'closed';

/**
 * Conexão WS global e leve do Dashboard (`/api/dashboard/notifications`).
 * Cada notificação traz só metadados; o cliente busca a sala e atualiza o IndexedDB.
 */
export function useDashboardSocket(enabled: boolean): SocketState {
  const [state, setState] = useState<SocketState>('connecting');

  useEffect(() => {
    if (!enabled) return;
    let ws: WebSocket | null = null;
    let retry = 0;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let keepAlive: ReturnType<typeof setInterval> | undefined;

    const connect = () => {
      setState('connecting');
      ws = new WebSocket(wsUrl('/dashboard/notifications'));
      ws.onopen = () => {
        retry = 0;
        setState('open');
        keepAlive = setInterval(() => ws?.readyState === 1 && ws.send('ping'), 25_000);
      };
      ws.onmessage = (ev) => {
        let msg: DashboardServerMessage;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        if (msg.type === 'notification') void handleNotification(msg.payload);
        else if (msg.type === 'chat') receiveChat(msg.message, msg.gameId);
      };
      ws.onclose = () => {
        clearInterval(keepAlive);
        setState('closed');
        if (stopped) return;
        const delay = Math.min(30_000, 1000 * 2 ** retry++);
        timer = setTimeout(connect, delay);
      };
    };
    connect();

    // Mensagens repassadas pelo Service Worker quando chega um Push com a aba aberta
    const onSw = (ev: MessageEvent) => {
      if (ev.data?.type === 'push') void handleNotification(ev.data.payload);
    };
    navigator.serviceWorker?.addEventListener('message', onSw);

    return () => {
      stopped = true;
      clearTimeout(timer);
      clearInterval(keepAlive);
      ws?.close();
      navigator.serviceWorker?.removeEventListener('message', onSw);
    };
  }, [enabled]);

  return state;
}

async function handleNotification(p: NotificationPayload) {
  const prev = await db.matches.get(p.roomId);
  await refreshRoom(p.roomId, { markUnread: true }).catch(() => {});
  const isOpen = location.hash === matchHref(p.roomId);
  if (isOpen) return;
  const changed = prev?.viewStatus !== p.status;
  const name = getCatalogEntry(p.gameId).name;
  if (p.message) showToast(`${name}: ${p.message}`, matchHref(p.roomId));
  else if (changed && p.status === 'YOUR_TURN') showToast(`${name}: sua vez!`, matchHref(p.roomId));
  else if (changed && p.status === 'FINISHED')
    showToast(`${name}: partida encerrada`, matchHref(p.roomId));
}

/* ------------------------------------------------------------------ Web Push */

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch (err) {
    console.warn('[sw] falha ao registrar', err);
    return null;
  }
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Pede permissão e assina Web Push. Retorna mensagem de status para a UI. */
export async function enablePush(): Promise<string> {
  if (!('Notification' in window) || !('PushManager' in window))
    return 'Este navegador não suporta notificações push.';
  const cfg = await api.config();
  if (!cfg.pushEnabled || !cfg.vapidPublicKey)
    return 'Push desativado no servidor (configure VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY).';
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'Permissão de notificação negada.';
  const reg = (await navigator.serviceWorker.getRegistration()) ?? (await registerServiceWorker());
  if (!reg) return 'Service Worker indisponível.';
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(cfg.vapidPublicKey),
    }));
  await api.pushSubscribe(sub.toJSON());
  await db.profile.update('me', { pushEnabled: true });
  return 'Notificações ativadas!';
}
