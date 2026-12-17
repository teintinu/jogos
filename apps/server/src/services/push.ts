import type { NotificationPayload } from '@jogos/shared';
import webpush from 'web-push';
import type { DB } from '../db/index.ts';
import { env, pushEnabled } from '../env.ts';

export interface PushSubscriptionInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

interface SubRow {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Web Push via VAPID. Sem chaves configuradas, vira no-op (o app continua funcionando). */
export class PushService {
  readonly enabled = pushEnabled;

  constructor(private readonly db: DB) {
    if (this.enabled) {
      webpush.setVapidDetails(env.vapid.subject, env.vapid.publicKey, env.vapid.privateKey);
    }
  }

  get publicKey(): string | null {
    return this.enabled ? env.vapid.publicKey : null;
  }

  subscribe(playerId: string, sub: PushSubscriptionInput) {
    this.db
      .query(
        `INSERT INTO push_subscriptions (endpoint, player_id, p256dh, auth, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(endpoint) DO UPDATE SET player_id = excluded.player_id,
           p256dh = excluded.p256dh, auth = excluded.auth`,
      )
      .run(sub.endpoint, playerId, sub.keys.p256dh, sub.keys.auth, Date.now());
  }

  unsubscribe(endpoint: string) {
    this.db.query('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
  }

  async send(playerId: string, payload: NotificationPayload): Promise<number> {
    if (!this.enabled) return 0;
    const subs = this.db
      .query<SubRow, [string]>(
        'SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE player_id = ?',
      )
      .all(playerId);
    const body = JSON.stringify(payload);
    let delivered = 0;
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            body,
            { TTL: 60 * 60 * 24 },
          );
          delivered++;
        } catch (err) {
          const code = (err as { statusCode?: number }).statusCode;
          // 404/410 = assinatura expirada → remove
          if (code === 404 || code === 410) this.unsubscribe(s.endpoint);
          else console.warn('[push] falha ao enviar', code ?? err);
        }
      }),
    );
    return delivered;
  }
}
