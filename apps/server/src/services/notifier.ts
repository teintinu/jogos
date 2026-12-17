import type { NotificationPayload } from '@jogos/shared';
import type { RealtimeHub } from '../realtime/hub.ts';
import type { PushService } from './push.ts';

/**
 * Entrega notificações ao jogador:
 *  1. Se houver Dashboard aberto (WS) → entrega por WS.
 *  2. Caso contrário (ou se `alsoPush`) → Web Push.
 */
export class Notifier {
  constructor(
    private readonly hub: RealtimeHub,
    private readonly push: PushService,
  ) {}

  notify(playerId: string, payload: NotificationPayload, opts: { alsoPush?: boolean } = {}) {
    const delivered = this.hub.sendDashboard(playerId, { type: 'notification', payload });
    if (!delivered || opts.alsoPush) {
      void this.push.send(playerId, payload).catch((err) => console.warn('[notifier]', err));
    }
  }
}
