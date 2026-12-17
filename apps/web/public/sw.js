/* Service Worker — recebe Web Push e abre/foca o app na partida certa. */

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

const TITLES = {
  YOUR_TURN: 'Sua vez de jogar!',
  OPPONENT_TURN: 'Partida atualizada',
  WAITING_PLAYERS: 'Aguardando jogadores',
  FINISHED: 'Partida encerrada',
};

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    /* payload inválido */
  }
  const title = TITLES[payload.status] ?? 'Jogos';
  const body = payload.message ?? `Partida ${payload.gameId ?? ''} (${payload.roomId ?? ''})`;
  event.waitUntil(
    (async () => {
      // Se alguma aba do app estiver visível, deixa o Dashboard (WS) cuidar do alerta.
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      clients.forEach((c) => c.postMessage({ type: 'push', payload }));
      if (clients.some((c) => c.visibilityState === 'visible')) return;
      await self.registration.showNotification(title, {
        body,
        tag: payload.roomId,
        renotify: true,
        data: payload,
        icon: '/favicon.svg',
      });
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const roomId = event.notification.data?.roomId;
  const url = roomId ? `/#/match/${roomId}` : '/';
  event.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const c of clients) {
        if ('focus' in c) {
          await c.navigate(url).catch(() => {});
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })(),
  );
});
