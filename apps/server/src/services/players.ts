import type { PlayerPublic, RegisterPlayerResponse } from '@jogos/shared';
import type { DB } from '../db/index.ts';
import { badRequest } from '../errors.ts';

function sha256(value: string): string {
  return new Bun.CryptoHasher('sha256').update(value).digest('hex');
}

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Buffer.from(bytes).toString('base64url');
}

/**
 * Identidade leve: o jogador recebe um token opaco no registro e o envia como
 * `Authorization: Bearer <token>` (HTTP) ou `?token=` (WebSocket).
 * Guardamos apenas o hash do token.
 */
export class PlayerService {
  constructor(private readonly db: DB) {}

  register(rawName: string): RegisterPlayerResponse {
    const name = rawName.trim().slice(0, 32);
    if (!name) throw badRequest('Nome obrigatório');
    const id = crypto.randomUUID();
    const token = randomToken();
    this.db
      .query('INSERT INTO players (id, name, token_hash, created_at) VALUES (?, ?, ?, ?)')
      .run(id, name, sha256(token), Date.now());
    return { player: { id, name }, token };
  }

  rename(playerId: string, rawName: string): PlayerPublic {
    const name = rawName.trim().slice(0, 32);
    if (!name) throw badRequest('Nome obrigatório');
    this.db.query('UPDATE players SET name = ? WHERE id = ?').run(name, playerId);
    return { id: playerId, name };
  }

  byToken(token: string | null | undefined): PlayerPublic | null {
    if (!token) return null;
    return (
      this.db
        .query<PlayerPublic, [string]>('SELECT id, name FROM players WHERE token_hash = ?')
        .get(sha256(token)) ?? null
    );
  }

  byAuthHeader(header: string | null | undefined): PlayerPublic | null {
    if (!header?.startsWith('Bearer ')) return null;
    return this.byToken(header.slice(7).trim());
  }
}
