import { cors } from '@elysiajs/cors';
import type { RoomClientMessage, RoomConfig, SubmitMoveBody } from '@jogos/shared';
import { Elysia, t } from 'elysia';
import type { DB } from './db/index.ts';
import { AppError, unauthorized } from './errors.ts';
import { getHiddenEngine } from './games/registry.ts';
import { RealtimeHub } from './realtime/hub.ts';
import { Notifier } from './services/notifier.ts';
import { PlayerService } from './services/players.ts';
import { PushService } from './services/push.ts';
import { RoomService } from './services/rooms.ts';

export interface AppDeps {
  db: DB;
  corsOrigin?: string;
  now?: () => number;
}

export function createServices(deps: AppDeps) {
  const hub = new RealtimeHub();
  const push = new PushService(deps.db);
  const notifier = new Notifier(hub, push);
  const players = new PlayerService(deps.db);
  const rooms = new RoomService(deps.db, hub, notifier, deps.now);
  return { hub, push, notifier, players, rooms };
}

export type Services = ReturnType<typeof createServices>;

/* ------------------------------------------------------------------ schemas */
const RoomConfigSchema = t.Object({
  gameId: t.String(),
  mode: t.Union([t.Literal('sync'), t.Literal('async')]),
  turnTimeoutSec: t.Number(),
  variant: t.String(),
  seats: t.Optional(t.Integer({ minimum: 1, maximum: 16 })),
});

const MoveOutcomeSchema = t.Union([
  t.Object({ kind: t.Literal('next'), nextPlayerId: t.String() }),
  t.Object({
    kind: t.Literal('finished'),
    winnerId: t.Union([t.String(), t.Null()]),
    reason: t.Optional(
      t.Union([t.Literal('normal'), t.Literal('timeout'), t.Literal('resign'), t.Literal('draw')]),
    ),
  }),
]);

const SubmitMoveSchema = t.Object({
  turnNumber: t.Integer({ minimum: 1 }),
  move: t.Any(),
  outcome: MoveOutcomeSchema,
});

const PushSubscriptionSchema = t.Object({
  endpoint: t.String({ minLength: 1 }),
  keys: t.Object({ p256dh: t.String(), auth: t.String() }),
});

/* ------------------------------------------------------------------ app */
export function createApp(deps: AppDeps, services: Services = createServices(deps)) {
  const { hub, push, players, rooms } = services;
  /** connId (ws.id) → { playerId, roomId? } */
  const conns = new Map<string, { playerId: string; roomId?: string }>();

  const requirePlayer = (authorization: string | undefined) => {
    const player = players.byAuthHeader(authorization);
    if (!player) throw unauthorized();
    return player;
  };

  const app = new Elysia({ prefix: '/api' })
    .onError(({ error, code, set }) => {
      if (error instanceof AppError) {
        set.status = error.status;
        return { error: error.message };
      }
      if (code === 'VALIDATION' || code === 'NOT_FOUND' || code === 'PARSE') return;
      console.error('[api]', error);
      set.status = 500;
      return { error: 'Erro interno' };
    })

    /* ---------------------------------------------------------- infra */
    .get('/health', () => ({ ok: true, time: Date.now() }))
    .get('/config', () => ({ pushEnabled: push.enabled, vapidPublicKey: push.publicKey }))

    /* ---------------------------------------------------------- jogadores */
    .post('/players', ({ body }) => players.register(body.name), {
      body: t.Object({ name: t.String({ minLength: 1, maxLength: 32 }) }),
    })
    .get('/players/me', ({ headers }) => requirePlayer(headers.authorization))
    .patch(
      '/players/me',
      ({ headers, body }) => players.rename(requirePlayer(headers.authorization).id, body.name),
      { body: t.Object({ name: t.String({ minLength: 1, maxLength: 32 }) }) },
    )

    /* ---------------------------------------------------------- salas */
    .get('/rooms', ({ headers }) => rooms.listForPlayer(requirePlayer(headers.authorization).id))
    .post(
      '/rooms',
      ({ headers, body }) =>
        rooms.create(requirePlayer(headers.authorization).id, body as RoomConfig),
      { body: RoomConfigSchema },
    )
    .get('/rooms/:id', ({ headers, params }) => {
      requirePlayer(headers.authorization);
      return rooms.get(params.id);
    })
    .post('/rooms/:id/join', ({ headers, params }) =>
      rooms.join(params.id, requirePlayer(headers.authorization).id),
    )
    .post('/rooms/:id/resign', ({ headers, params }) =>
      rooms.resign(params.id, requirePlayer(headers.authorization).id),
    )
    .post(
      '/rooms/:id/rematch',
      ({ headers, params, body }) =>
        rooms.rematch(params.id, requirePlayer(headers.authorization).id, {
          accept: body?.accept,
          config: body?.config as RoomConfig | undefined,
        }),
      {
        body: t.Optional(
          t.Object({ accept: t.Optional(t.Boolean()), config: t.Optional(RoomConfigSchema) }),
        ),
      },
    )
    .patch(
      '/rooms/:id/config',
      ({ headers, params, body }) =>
        rooms.updateConfig(params.id, requirePlayer(headers.authorization).id, body as RoomConfig),
      { body: RoomConfigSchema },
    )
    .post(
      '/rooms/:id/timeout',
      ({ headers, params, body }) =>
        rooms.proposeTimeout(params.id, requirePlayer(headers.authorization).id, body.seconds),
      { body: t.Object({ seconds: t.Union([t.Number(), t.Null()]) }) },
    )
    .post('/rooms/:id/claim-timeout', ({ headers, params }) =>
      rooms.claimTimeout(params.id, requirePlayer(headers.authorization).id),
    )

    /* ---------------------------------------------------------- informação perfeita (fila) */
    .get(
      '/rooms/:id/moves',
      ({ headers, params, query }) =>
        rooms.listMoves(params.id, requirePlayer(headers.authorization).id, query.since ?? 0),
      { query: t.Object({ since: t.Optional(t.Numeric()) }) },
    )
    .post(
      '/rooms/:id/moves',
      ({ headers, params, body }) =>
        rooms.submitMove(params.id, requirePlayer(headers.authorization).id, body as SubmitMoveBody),
      { body: SubmitMoveSchema },
    )

    /* ---------------------------------------------------------- informação oculta */
    .get('/rooms/:id/hidden/view', ({ headers, params }) =>
      rooms.hiddenView(params.id, requirePlayer(headers.authorization).id),
    )
    .post(
      '/rooms/:id/hidden/action',
      ({ headers, params, body }) =>
        rooms.hiddenAction(params.id, requirePlayer(headers.authorization).id, body.action),
      { body: t.Object({ action: t.Any() }) },
    )

    /* ---------------------------------------------------------- chat da sala */
    .get(
      '/rooms/:id/chat',
      ({ headers, params, query }) =>
        rooms.listChat(params.id, requirePlayer(headers.authorization).id, query.since ?? 0),
      { query: t.Object({ since: t.Optional(t.Numeric()) }) },
    )
    .post(
      '/rooms/:id/chat',
      ({ headers, params, body }) =>
        rooms.postChat(params.id, requirePlayer(headers.authorization).id, body.text),
      { body: t.Object({ text: t.String({ minLength: 1, maxLength: 500 }) }) },
    )

    /* ---------------------------------------------------------- push */
    .post(
      '/push/subscribe',
      ({ headers, body }) => {
        push.subscribe(requirePlayer(headers.authorization).id, body);
        return { ok: true };
      },
      { body: PushSubscriptionSchema },
    )
    .post(
      '/push/unsubscribe',
      ({ headers, body }) => {
        requirePlayer(headers.authorization);
        push.unsubscribe(body.endpoint);
        return { ok: true };
      },
      { body: t.Object({ endpoint: t.String() }) },
    )

    /* ---------------------------------------------------------- WS: Dashboard */
    .ws('/dashboard/notifications', {
      query: t.Object({ token: t.String() }),
      open(ws) {
        const player = players.byToken(ws.data.query.token);
        if (!player) {
          ws.close(4401, 'unauthorized');
          return;
        }
        conns.set(ws.id, { playerId: player.id });
        hub.addDashboard(player.id, ws.id, { send: (d) => ws.raw.send(d) });
        ws.raw.send(JSON.stringify({ type: 'hello', playerId: player.id }));
      },
      message(ws) {
        // Keep-alive: o cliente pode mandar qualquer coisa; respondemos pong.
        ws.raw.send('{"type":"pong"}');
      },
      close(ws) {
        const c = conns.get(ws.id);
        if (c) hub.removeDashboard(c.playerId, ws.id);
        conns.delete(ws.id);
      },
    })

    /* ---------------------------------------------------------- WS: sala (sinalização + eventos) */
    .ws('/rooms/:id/ws', {
      query: t.Object({ token: t.String() }),
      open(ws) {
        const roomId = ws.data.params.id;
        const player = players.byToken(ws.data.query.token);
        if (!player) {
          ws.close(4401, 'unauthorized');
          return;
        }
        let room: ReturnType<typeof rooms.get>;
        try {
          room = rooms.get(roomId);
          rooms.requireMember(room, player.id);
        } catch {
          ws.close(4403, 'forbidden');
          return;
        }
        conns.set(ws.id, { playerId: player.id, roomId });
        hub.joinRoom(roomId, player.id, ws.id, { send: (d) => ws.raw.send(d) });
        ws.raw.send(JSON.stringify({ type: 'room', room }));
        if (room.status !== 'waiting' && getHiddenEngine(room.gameId)) {
          try {
            ws.raw.send(
              JSON.stringify({ type: 'hidden-view', view: rooms.hiddenView(roomId, player.id) }),
            );
          } catch {
            /* estado ainda não existe */
          }
        }
        hub.broadcastRoom(roomId, { type: 'presence', online: hub.onlineInRoom(roomId) });
      },
      message(ws, raw) {
        const c = conns.get(ws.id);
        if (!c?.roomId) return;
        let msg: RoomClientMessage;
        try {
          msg = (typeof raw === 'string' ? JSON.parse(raw) : raw) as RoomClientMessage;
        } catch {
          return;
        }
        if (msg.type === 'ping') {
          ws.raw.send('{"type":"pong"}');
          return;
        }
        if (msg.type === 'signal' && typeof msg.to === 'string') {
          // Sinalização WebRTC: repasse cego apenas para membros da mesma sala.
          hub.sendRoomPlayer(c.roomId, msg.to, {
            type: 'signal',
            from: c.playerId,
            signal: msg.signal,
          });
        }
      },
      close(ws) {
        const c = conns.get(ws.id);
        conns.delete(ws.id);
        if (!c?.roomId) return;
        hub.leaveRoom(c.roomId, ws.id);
        hub.broadcastRoom(c.roomId, { type: 'presence', online: hub.onlineInRoom(c.roomId) });
      },
    });

  // CORS só é necessário em dev quando o front roda em outra origem sem proxy.
  if (deps.corsOrigin) {
    return new Elysia().use(cors({ origin: deps.corsOrigin.split(',') })).use(app);
  }
  return app;
}

export type App = ReturnType<typeof createApp>;
