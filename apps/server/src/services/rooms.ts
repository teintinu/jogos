import {
  type ChatMessage,
  type FinishReason,
  type GameConfig,
  type GameId,
  getCatalogEntry,
  isGameId,
  type MoveRecord,
  matchViewStatus,
  type PlayerPublic,
  type RematchProposal,
  type Room,
  type RoomConfig,
  type SubmitMoveBody,
  seatChoices,
  type TimeoutProposal,
} from '@jogos/shared';
import type { DB } from '../db/index.ts';
import { AppError, badRequest, conflict, forbidden, notFound } from '../errors.ts';
import { getHiddenEngine } from '../games/registry.ts';
import { GameRuleError, type HiddenGameEngine, type Rng, secureRandom } from '../games/types.ts';
import type { RealtimeHub } from '../realtime/hub.ts';
import type { Notifier } from './notifier.ts';

interface RoomRow {
  id: string;
  game_id: GameId;
  mode: 'sync' | 'async';
  variant: string;
  turn_timeout_sec: number;
  status: Room['status'];
  created_by: string;
  max_players: number;
  current_player_id: string | null;
  active_players: string;
  turn_number: number;
  turn_deadline: number | null;
  deadline_warned: number;
  winner_id: string | null;
  winner_ids: string;
  finish_reason: FinishReason | null;
  match_number: number;
  rematch_votes: string;
  series: string;
  timeout_proposal: string | null;
  rematch_proposal: string | null;
  created_at: number;
  updated_at: number;
}

interface MoveRow {
  room_id: string;
  turn_number: number;
  player_id: string;
  payload: string;
  created_at: number;
}

interface ChatRow {
  id: number;
  room_id: string;
  player_id: string;
  text: string;
  created_at: number;
}

const MIN_TIMEOUT_SEC = 10;
const MAX_TIMEOUT_SEC = 30 * 24 * 3600;

function shortId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map((b) => (b % 36).toString(36)).join('') + Date.now().toString(36).slice(-2);
}

const isSubset = (a: string[], b: string[]) => a.every((x) => b.includes(x));

export class RoomService {
  private lastChat = new Map<string, number>();

  constructor(
    private readonly db: DB,
    private readonly hub: RealtimeHub,
    private readonly notifier: Notifier,
    private readonly now: () => number = Date.now,
    private readonly rng: Rng = secureRandom,
  ) {}

  // ---------------------------------------------------------------- leitura
  get(roomId: string): Room {
    const row = this.db.query<RoomRow, [string]>('SELECT * FROM rooms WHERE id = ?').get(roomId);
    if (!row) throw notFound('Sala não encontrada');
    return this.toRoom(row);
  }

  listForPlayer(playerId: string): Room[] {
    const rows = this.db
      .query<RoomRow, [string]>(
        `SELECT r.* FROM rooms r JOIN room_players rp ON rp.room_id = r.id
         WHERE rp.player_id = ? ORDER BY r.updated_at DESC LIMIT 200`,
      )
      .all(playerId);
    return rows.map((r) => this.toRoom(r));
  }

  listMoves(roomId: string, playerId: string, sinceTurn = 0): MoveRecord[] {
    this.requireMember(this.get(roomId), playerId);
    return this.db
      .query<MoveRow, [string, number]>(
        'SELECT * FROM moves WHERE room_id = ? AND turn_number > ? ORDER BY turn_number',
      )
      .all(roomId, sinceTurn)
      .map(toMove);
  }

  // ---------------------------------------------------------------- criação / entrada
  /** Valida jogo/modo/variante/tempo (comum a criar sala, trocar de jogo e convite). */
  private validateConfig(config: GameConfig) {
    if (!isGameId(config.gameId)) throw badRequest('Jogo inválido');
    const game = getCatalogEntry(config.gameId);
    if (!game.available) throw badRequest('Jogo ainda não disponível');
    if (!game.modes.includes(config.mode)) throw badRequest('Modo não suportado por este jogo');
    if (!game.variants.some((v) => v.id === config.variant)) throw badRequest('Variante inválida');
    const timeout = Math.round(config.turnTimeoutSec);
    if (!(timeout >= MIN_TIMEOUT_SEC && timeout <= MAX_TIMEOUT_SEC))
      throw badRequest('Limite de tempo fora do intervalo');
    return { game, timeout };
  }

  /**
   * Troca o jogo/configuração de uma sala que ainda aguarda jogadores (só quem criou).
   * Os lugares precisam caber em quem já entrou; se lotar, a partida começa.
   */
  updateConfig(roomId: string, playerId: string, config: RoomConfig): Room {
    const room = this.get(roomId);
    this.requireMember(room, playerId);
    if (room.createdBy !== playerId) throw forbidden('Só quem criou a sala pode trocar o jogo');
    if (room.status !== 'waiting') throw conflict('A partida já começou');
    const { game, timeout } = this.validateConfig(config);
    const seats = config.seats ?? game.minPlayers;
    if (!seatChoices(game).includes(seats)) throw badRequest('Número de jogadores inválido');
    if (seats < room.players.length)
      throw conflict(`Já há ${room.players.length} jogadores na sala`);
    this.db
      .query(
        `UPDATE rooms SET game_id = ?, mode = ?, variant = ?, turn_timeout_sec = ?, max_players = ?,
           timeout_proposal = NULL, updated_at = ? WHERE id = ?`,
      )
      .run(game.id, config.mode, config.variant, timeout, seats, this.now(), roomId);
    const updated = this.get(roomId);
    if (updated.players.length === seats) return this.activate(updated);
    this.publishQuiet(roomId, `Jogo trocado para ${game.name}`);
    return updated;
  }

  create(playerId: string, config: RoomConfig): Room {
    const { game, timeout } = this.validateConfig(config);
    const seats = config.seats ?? game.minPlayers;
    if (!seatChoices(game).includes(seats)) throw badRequest('Número de jogadores inválido');

    const id = shortId();
    const now = this.now();
    this.db.transaction(() => {
      this.db
        .query(
          `INSERT INTO rooms (id, game_id, mode, variant, turn_timeout_sec, status, created_by,
             max_players, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'waiting', ?, ?, ?, ?)`,
        )
        .run(id, game.id, config.mode, config.variant, timeout, playerId, seats, now, now);
      this.db
        .query('INSERT INTO room_players (room_id, player_id, seat, joined_at) VALUES (?, ?, 0, ?)')
        .run(id, playerId, now);
    })();
    const room = this.get(id);
    // Sala de um lugar (puzzles solo) já começa com o criador.
    if (room.players.length === room.maxPlayers) return this.activate(room);
    return room;
  }

  join(roomId: string, playerId: string): Room {
    const room = this.get(roomId);
    if (room.players.some((p) => p.id === playerId)) return room;
    if (room.status !== 'waiting') throw conflict('A sala já começou ou terminou');
    if (room.players.length >= room.maxPlayers) throw conflict('Sala cheia');

    const now = this.now();
    this.db
      .query('INSERT INTO room_players (room_id, player_id, seat, joined_at) VALUES (?, ?, ?, ?)')
      .run(roomId, playerId, room.players.length, now);
    this.touch(roomId);

    const updated = this.get(roomId);
    if (updated.players.length === updated.maxPlayers) return this.activate(updated);
    this.publish(updated);
    return updated;
  }

  private activate(room: Room): Room {
    const now = this.now();
    const ids = room.players.map((p) => p.id);
    let active = ids.slice(0, 1);

    const engine = getHiddenEngine(room.gameId);
    if (engine) {
      const state = engine.init(ids, room.variant, this.rng);
      active = engine.activePlayers(state);
      this.saveHidden(room.id, state);
    }

    this.db
      .query(
        `UPDATE rooms SET status = 'active', current_player_id = ?, active_players = ?,
           turn_deadline = ?, deadline_warned = 0, updated_at = ? WHERE id = ?`,
      )
      .run(
        active[0] ?? null,
        JSON.stringify(active),
        now + room.turnTimeoutSec * 1000,
        now,
        room.id,
      );

    const updated = this.get(room.id);
    this.publish(updated);
    if (engine) this.publishHiddenViews(updated);
    return updated;
  }

  // ---------------------------------------------------------------- informação perfeita
  /**
   * Fila de mensagens: o servidor NÃO valida regras do jogo.
   * Valida apenas: sala ativa, jogador da vez, ordem (turnNumber) e consistência do outcome.
   * Reenvio idempotente (mesmo turno, mesmo jogador) devolve a jogada já gravada.
   */
  submitMove(
    roomId: string,
    playerId: string,
    body: SubmitMoveBody,
  ): { room: Room; move: MoveRecord } {
    const room = this.get(roomId);
    this.requireMember(room, playerId);
    if (getHiddenEngine(room.gameId))
      throw badRequest('Jogo com estado no servidor: use /hidden/action');

    const existing = this.db
      .query<MoveRow, [string, number]>('SELECT * FROM moves WHERE room_id = ? AND turn_number = ?')
      .get(roomId, body.turnNumber);
    if (existing) {
      if (existing.player_id === playerId) return { room, move: toMove(existing) };
      throw conflict('Turno já jogado pelo oponente');
    }

    if (room.status !== 'active') throw conflict('Sala não está ativa');
    if (!room.activePlayerIds.includes(playerId)) throw forbidden('Não é sua vez');
    if (body.turnNumber !== room.turnNumber + 1)
      throw conflict(`turnNumber esperado: ${room.turnNumber + 1}`);

    const memberIds = new Set(room.players.map((p) => p.id));
    const { outcome } = body;
    if (outcome.kind === 'next' && !memberIds.has(outcome.nextPlayerId))
      throw badRequest('nextPlayerId inválido');
    if (
      outcome.kind === 'finished' &&
      outcome.winnerId !== null &&
      !memberIds.has(outcome.winnerId)
    )
      throw badRequest('winnerId inválido');

    const now = this.now();
    const move: MoveRecord = {
      roomId,
      turnNumber: body.turnNumber,
      playerId,
      move: body.move,
      createdAt: now,
    };

    this.db.transaction(() => {
      this.db
        .query(
          'INSERT INTO moves (room_id, turn_number, player_id, payload, created_at) VALUES (?, ?, ?, ?, ?)',
        )
        .run(roomId, move.turnNumber, playerId, JSON.stringify(move.move), now);
      this.db.query('UPDATE rooms SET turn_number = ? WHERE id = ?').run(move.turnNumber, roomId);
      if (outcome.kind === 'next') {
        this.setActive(roomId, [outcome.nextPlayerId], true);
      } else {
        this.markFinished(
          roomId,
          outcome.winnerId ? [outcome.winnerId] : [],
          outcome.reason ?? (outcome.winnerId ? 'normal' : 'draw'),
        );
      }
    })();

    const updated = this.get(roomId);
    this.hub.broadcastRoom(roomId, { type: 'move', move });
    this.publish(updated);
    return { room: updated, move };
  }

  // ---------------------------------------------------------------- servidor autoritativo
  hiddenView(roomId: string, playerId: string): unknown {
    const room = this.get(roomId);
    this.requireMember(room, playerId);
    const engine = getHiddenEngine(room.gameId);
    if (!engine) throw badRequest('Este jogo não tem estado no servidor');
    const state = this.loadHidden(roomId);
    if (state === undefined) throw conflict('Partida ainda não começou');
    return engine.view(state, playerId);
  }

  hiddenAction(
    roomId: string,
    playerId: string,
    rawAction: unknown,
  ): { room: Room; view: unknown } {
    const room = this.get(roomId);
    this.requireMember(room, playerId);
    const engine = getHiddenEngine(room.gameId);
    if (!engine) throw badRequest('Este jogo não tem estado no servidor');
    if (room.status !== 'active') throw conflict('Sala não está ativa');
    const state = this.loadHidden(roomId);
    if (state === undefined) throw conflict('Partida ainda não começou');

    let next: unknown;
    try {
      next = engine.act(state, playerId, engine.parseAction(rawAction), this.rng);
    } catch (err) {
      if (err instanceof GameRuleError) throw new AppError(422, err.message);
      throw err;
    }
    const updated = this.commitHidden(room, engine, next);
    return { room: updated, view: engine.view(next, playerId) };
  }

  /** Persiste o novo estado do engine e atualiza turno/fim da sala. */
  private commitHidden(room: Room, engine: HiddenGameEngine, next: unknown): Room {
    const result = engine.result(next);
    this.db.transaction(() => {
      this.saveHidden(room.id, next);
      this.db.query('UPDATE rooms SET turn_number = turn_number + 1 WHERE id = ?').run(room.id);
      if (result) {
        this.markFinished(room.id, result.winners, result.winners.length ? 'normal' : 'draw');
      } else {
        const active = engine.activePlayers(next);
        // Prazo reinicia quando entra alguém novo na vez; em jogadas simultâneas,
        // quem ainda não jogou mantém o prazo original.
        this.setActive(room.id, active, !isSubset(active, room.activePlayerIds));
      }
    })();
    const updated = this.get(room.id);
    this.publish(updated);
    this.publishHiddenViews(updated, next);
    return updated;
  }

  // ---------------------------------------------------------------- chat
  listChat(roomId: string, playerId: string, sinceId = 0): ChatMessage[] {
    this.requireMember(this.get(roomId), playerId);
    return this.db
      .query<ChatRow, [string, number]>(
        'SELECT * FROM chat_messages WHERE room_id = ? AND id > ? ORDER BY id DESC LIMIT 200',
      )
      .all(roomId, sinceId)
      .reverse()
      .map(toChat);
  }

  postChat(roomId: string, playerId: string, rawText: string): ChatMessage {
    const room = this.get(roomId);
    this.requireMember(room, playerId);
    const engine = getHiddenEngine(room.gameId);
    if (engine?.canChat && room.status === 'active') {
      const state = this.loadHidden(roomId);
      if (state !== undefined && !engine.canChat(state, playerId))
        throw forbidden('Você não pode falar agora');
    }
    const text = rawText.trim().slice(0, 500);
    if (!text) throw badRequest('Mensagem vazia');
    const now = this.now();
    const key = `${roomId}:${playerId}`;
    if (now - (this.lastChat.get(key) ?? 0) < 400)
      throw new AppError(429, 'Calma! Mensagens rápidas demais');
    this.lastChat.set(key, now);
    const row = this.db
      .query<ChatRow, [string, string, string, number]>(
        'INSERT INTO chat_messages (room_id, player_id, text, created_at) VALUES (?, ?, ?, ?) RETURNING *',
      )
      .get(roomId, playerId, text, now) as ChatRow;
    const message = toChat(row);
    this.hub.broadcastRoom(roomId, { type: 'chat', message });
    // também no WS do Dashboard: o contador de mensagens funciona mesmo fora desta sala
    for (const p of room.players) {
      if (p.id !== playerId)
        this.hub.sendDashboard(p.id, { type: 'chat', message, gameId: room.gameId });
    }
    return message;
  }

  // ---------------------------------------------------------------- fim de partida
  resign(roomId: string, playerId: string): Room {
    const room = this.get(roomId);
    this.requireMember(room, playerId);
    if (room.status === 'finished') return room;
    const others = room.players.filter((p) => p.id !== playerId).map((p) => p.id);
    return this.finish(room, room.status === 'waiting' ? [] : others, 'resign');
  }

  /** O peer pode reivindicar W.O. quando o relógio de quem está na vez estourou. */
  claimTimeout(roomId: string, playerId: string): Room {
    const room = this.get(roomId);
    this.requireMember(room, playerId);
    if (room.status !== 'active') return room;
    if (room.activePlayerIds.includes(playerId)) throw forbidden('O relógio estourado é o seu');
    if (!room.turnDeadline || room.turnDeadline > this.now())
      throw conflict('O tempo do oponente ainda não acabou');
    return this.expire(room);
  }

  /**
   * Turno expirado. Engines com `onTimeout` decidem (jogada automática, eliminação...);
   * caso contrário quem estourou perde e os demais vencem.
   */
  private expire(room: Room): Room {
    const engine = getHiddenEngine(room.gameId);
    if (engine?.onTimeout) {
      const state = this.loadHidden(room.id);
      if (state !== undefined) {
        try {
          const next = engine.onTimeout(state, room.activePlayerIds, this.rng);
          const updated = this.commitHidden(room, engine, next);
          // Garante progresso: se o engine não mudou ninguém da vez, força reinício do prazo.
          if (updated.status === 'active' && updated.turnDeadline === room.turnDeadline) {
            this.setActive(room.id, updated.activePlayerIds, true);
            return this.get(room.id);
          }
          return updated;
        } catch (err) {
          console.warn('[timeouts] onTimeout falhou, aplicando W.O.', err);
        }
      }
    }
    const winners = room.players
      .map((p) => p.id)
      .filter((id) => !room.activePlayerIds.includes(id));
    return this.finish(room, winners, 'timeout');
  }

  /** Varredura periódica: aplica timeouts e avisa quem está perto de estourar. */
  sweepTimeouts(): { expired: number; warned: number } {
    const now = this.now();
    const expired = this.db
      .query<RoomRow, [number]>(
        `SELECT * FROM rooms WHERE status = 'active' AND turn_deadline IS NOT NULL AND turn_deadline < ?`,
      )
      .all(now);
    for (const row of expired) this.expire(this.toRoom(row));

    // Aviso de tempo acabando (só assíncrono): faltando 10% do tempo ou 1h, o que for menor.
    const warnRows = this.db
      .query<RoomRow, [number]>(
        `SELECT * FROM rooms WHERE status = 'active' AND mode = 'async' AND deadline_warned = 0
           AND turn_deadline IS NOT NULL
           AND turn_deadline - ? < MIN(3600000, turn_timeout_sec * 100)`,
      )
      .all(now);
    for (const row of warnRows) {
      this.db.query('UPDATE rooms SET deadline_warned = 1 WHERE id = ?').run(row.id);
      for (const pid of this.toRoom(row).activePlayerIds) {
        this.notifier.notify(
          pid,
          {
            roomId: row.id,
            gameId: row.game_id,
            status: 'YOUR_TURN',
            turnDeadline: row.turn_deadline,
            message: 'Seu tempo para jogar está acabando!',
          },
          { alsoPush: true },
        );
      }
    }
    return { expired: expired.length, warned: warnRows.length };
  }

  private finish(room: Room, winners: string[], reason: FinishReason): Room {
    this.markFinished(room.id, winners, reason);
    const updated = this.get(room.id);
    this.publish(updated);
    return updated;
  }

  private markFinished(roomId: string, winners: string[], reason: FinishReason) {
    const row = this.db
      .query<{ series: string; status: string }, [string]>(
        'SELECT series, status FROM rooms WHERE id = ?',
      )
      .get(roomId);
    const series = parseSeries(row?.series);
    if (row?.status !== 'finished') for (const w of winners) series[w] = (series[w] ?? 0) + 1;
    this.db
      .query(
        `UPDATE rooms SET status = 'finished', current_player_id = NULL, active_players = '[]',
           turn_deadline = NULL, winner_id = ?, winner_ids = ?, finish_reason = ?, series = ?,
           rematch_votes = '[]', rematch_proposal = NULL, timeout_proposal = NULL, updated_at = ?
         WHERE id = ?`,
      )
      .run(
        winners[0] ?? null,
        JSON.stringify(winners),
        reason,
        JSON.stringify(series),
        this.now(),
        roomId,
      );
  }

  // ---------------------------------------------------------------- tempo por jogada
  /**
   * Propõe/aceita um novo tempo por jogada. Com todos de acordo, passa a valer na hora e o
   * prazo do turno atual reinicia com o novo tempo. `seconds = null` recusa a proposta pendente.
   * Sozinho na sala (aguardando oponente), a mudança é imediata.
   */
  proposeTimeout(roomId: string, playerId: string, seconds: number | null): Room {
    const room = this.get(roomId);
    this.requireMember(room, playerId);
    if (room.status === 'finished') throw conflict('A partida já terminou');
    const now = this.now();
    if (seconds === null) {
      this.db
        .query('UPDATE rooms SET timeout_proposal = NULL, updated_at = ? WHERE id = ?')
        .run(now, roomId);
      return this.publishQuiet(roomId, 'Proposta de tempo recusada');
    }
    const secs = Math.round(seconds);
    if (!(secs >= MIN_TIMEOUT_SEC && secs <= MAX_TIMEOUT_SEC))
      throw badRequest('Tempo fora do intervalo');
    const prev = room.timeoutProposal;
    const proposal: TimeoutProposal =
      prev && prev.seconds === secs
        ? { ...prev, accepted: [...new Set([...prev.accepted, playerId])] }
        : { seconds: secs, by: playerId, accepted: [playerId] };
    const everyone = room.players.every((p) => proposal.accepted.includes(p.id));
    if (!everyone) {
      this.db
        .query('UPDATE rooms SET timeout_proposal = ?, updated_at = ? WHERE id = ?')
        .run(JSON.stringify(proposal), now, roomId);
      return this.publishQuiet(roomId, 'Proposta para mudar o limite de tempo por jogada');
    }
    this.db
      .query(
        `UPDATE rooms SET turn_timeout_sec = ?, timeout_proposal = NULL, deadline_warned = 0,
           turn_deadline = CASE WHEN status = 'active' THEN ? ELSE turn_deadline END,
           updated_at = ? WHERE id = ?`,
      )
      .run(secs, now + secs * 1000, now, roomId);
    const updated = this.get(roomId);
    this.publish(updated);
    return updated;
  }

  /** Atualiza telas abertas sem disparar Push. */
  private publishQuiet(roomId: string, message?: string): Room {
    const room = this.get(roomId);
    this.hub.broadcastRoom(roomId, { type: 'room', room });
    for (const p of room.players) {
      this.hub.sendDashboard(p.id, {
        type: 'notification',
        payload: { roomId, gameId: room.gameId, status: matchViewStatus(room, p.id), message },
      });
    }
    return room;
  }

  // ---------------------------------------------------------------- continuar jogando
  /**
   * Convite para continuar jogando na MESMA sala, no mesmo jogo ou em outro.
   *  - `config`: (re)propõe o jogo (substitui o convite anterior; quem propõe já aceita).
   *  - `accept: true` sem convite: propõe o mesmo jogo; com convite: aceita.
   *  - `accept: false`: recusa/cancela o convite (some para todos).
   * Quando todos aceitam, a sala recomeça com o jogo do convite: jogadas/estado apagados,
   * assentos rodam uma posição (alterna quem começa; duplas se mantêm) e a série é preservada.
   */
  rematch(
    roomId: string,
    playerId: string,
    opts: { accept?: boolean; config?: GameConfig } = {},
  ): Room {
    const room = this.get(roomId);
    this.requireMember(room, playerId);
    if (room.status !== 'finished') throw conflict('A partida ainda não terminou');
    const accept = opts.accept ?? true;
    const now = this.now();
    const me = room.players.find((p) => p.id === playerId)?.name ?? 'Alguém';

    if (!opts.config && !accept) {
      this.saveProposal(roomId, null);
      return this.publishQuiet(
        roomId,
        room.rematchProposal ? `${me} recusou o convite` : undefined,
      );
    }

    let proposal: RematchProposal;
    const prev = room.rematchProposal;
    if (opts.config) {
      const { game, timeout } = this.validateConfig(opts.config);
      if (!seatChoices(game).includes(room.players.length))
        throw badRequest(`${game.name} não pode ser jogado por ${room.players.length} jogadores`);
      proposal = {
        by: playerId,
        config: {
          gameId: game.id,
          mode: opts.config.mode,
          variant: opts.config.variant,
          turnTimeoutSec: timeout,
        },
        accepted: [playerId],
      };
    } else if (prev) {
      proposal = { ...prev, accepted: [...new Set([...prev.accepted, playerId])] };
    } else {
      proposal = {
        by: playerId,
        config: {
          gameId: room.gameId,
          mode: room.mode,
          variant: room.variant,
          turnTimeoutSec: room.turnTimeoutSec,
        },
        accepted: [playerId],
      };
    }

    if (!room.players.every((p) => proposal.accepted.includes(p.id))) {
      this.saveProposal(roomId, proposal);
      const updated = this.get(roomId);
      this.hub.broadcastRoom(roomId, { type: 'room', room: updated });
      const game = getCatalogEntry(proposal.config.gameId);
      const isNew = !prev || !!opts.config;
      for (const p of updated.players) {
        const payload = {
          roomId,
          gameId: updated.gameId,
          status: matchViewStatus(updated, p.id),
          message:
            p.id === playerId
              ? undefined
              : isNew
                ? `${me} convidou para jogar ${game.emoji} ${game.name}`
                : `${me} aceitou jogar ${game.name}`,
        };
        // convite novo para quem ainda não aceitou → Push se não houver Dashboard aberto
        if (isNew && !proposal.accepted.includes(p.id)) this.notifier.notify(p.id, payload);
        else this.hub.sendDashboard(p.id, { type: 'notification', payload });
      }
      return updated;
    }

    const cfg = proposal.config;
    const n = room.players.length;
    this.db.transaction(() => {
      // roda os assentos: quem era o 2º passa a começar
      room.players.forEach((p, i) => {
        this.db
          .query('UPDATE room_players SET seat = ? WHERE room_id = ? AND player_id = ?')
          .run(n + i, roomId, p.id);
      });
      room.players.forEach((p, i) => {
        this.db
          .query('UPDATE room_players SET seat = ? WHERE room_id = ? AND player_id = ?')
          .run((i - 1 + n) % n, roomId, p.id);
      });
      this.db.query('DELETE FROM moves WHERE room_id = ?').run(roomId);
      this.db.query('DELETE FROM hidden_states WHERE room_id = ?').run(roomId);
      this.db
        .query(
          `UPDATE rooms SET status = 'waiting', turn_number = 0, winner_id = NULL, winner_ids = '[]',
             finish_reason = NULL, rematch_votes = '[]', rematch_proposal = NULL,
             game_id = ?, mode = ?, variant = ?, turn_timeout_sec = ?,
             match_number = match_number + 1, updated_at = ? WHERE id = ?`,
        )
        .run(cfg.gameId, cfg.mode, cfg.variant, cfg.turnTimeoutSec, now, roomId);
    })();
    return this.activate(this.get(roomId));
  }

  private saveProposal(roomId: string, proposal: RematchProposal | null) {
    this.db
      .query(
        'UPDATE rooms SET rematch_proposal = ?, rematch_votes = ?, updated_at = ? WHERE id = ?',
      )
      .run(
        proposal ? JSON.stringify(proposal) : null,
        JSON.stringify(proposal?.accepted ?? []),
        this.now(),
        roomId,
      );
  }

  private setActive(roomId: string, active: string[], resetDeadline: boolean) {
    const now = this.now();
    if (resetDeadline) {
      this.db
        .query(
          `UPDATE rooms SET current_player_id = ?, active_players = ?,
             turn_deadline = ? + turn_timeout_sec * 1000, deadline_warned = 0, updated_at = ?
           WHERE id = ?`,
        )
        .run(active[0] ?? null, JSON.stringify(active), now, now, roomId);
    } else {
      this.db
        .query(
          'UPDATE rooms SET current_player_id = ?, active_players = ?, updated_at = ? WHERE id = ?',
        )
        .run(active[0] ?? null, JSON.stringify(active), now, roomId);
    }
  }

  // ---------------------------------------------------------------- helpers
  requireMember(room: Room, playerId: string) {
    if (!room.players.some((p) => p.id === playerId)) throw forbidden('Você não está nesta sala');
  }

  private loadHidden(roomId: string): unknown {
    const row = this.db
      .query<{ state: string }, [string]>('SELECT state FROM hidden_states WHERE room_id = ?')
      .get(roomId);
    return row ? JSON.parse(row.state) : undefined;
  }

  private saveHidden(roomId: string, state: unknown) {
    this.db
      .query('INSERT OR REPLACE INTO hidden_states (room_id, state, updated_at) VALUES (?, ?, ?)')
      .run(roomId, JSON.stringify(state), this.now());
  }

  private touch(roomId: string) {
    this.db.query('UPDATE rooms SET updated_at = ? WHERE id = ?').run(this.now(), roomId);
  }

  /** Envia a visão filtrada de cada jogador apenas para as conexões DAQUELE jogador. */
  private publishHiddenViews(room: Room, state?: unknown) {
    const engine = getHiddenEngine(room.gameId);
    if (!engine) return;
    const s = state ?? this.loadHidden(room.id);
    if (s === undefined) return;
    for (const p of room.players) {
      this.hub.sendRoomPlayer(room.id, p.id, { type: 'hidden-view', view: engine.view(s, p.id) });
    }
  }

  /** Atualiza quem está na sala (WS) e os Dashboards (WS/Push) de todos os jogadores. */
  private publish(room: Room) {
    this.hub.broadcastRoom(room.id, { type: 'room', room });
    for (const p of room.players) {
      const status = matchViewStatus(room, p.id);
      const payload = {
        roomId: room.id,
        gameId: room.gameId,
        status,
        turnDeadline: room.turnDeadline,
      };
      if (status === 'YOUR_TURN' || status === 'FINISHED') this.notifier.notify(p.id, payload);
      else this.hub.sendDashboard(p.id, { type: 'notification', payload });
    }
  }

  private toRoom(row: RoomRow): Room {
    const players = this.db
      .query<PlayerPublic, [string]>(
        `SELECT p.id, p.name FROM room_players rp JOIN players p ON p.id = rp.player_id
         WHERE rp.room_id = ? ORDER BY rp.seat`,
      )
      .all(row.id);
    const active = parseIds(row.active_players);
    const winners = parseIds(row.winner_ids);
    return {
      id: row.id,
      gameId: row.game_id,
      mode: row.mode,
      variant: row.variant,
      turnTimeoutSec: row.turn_timeout_sec,
      status: row.status,
      createdBy: row.created_by,
      players,
      maxPlayers: row.max_players,
      currentPlayerId: row.current_player_id,
      activePlayerIds: active.length || !row.current_player_id ? active : [row.current_player_id],
      turnNumber: row.turn_number,
      turnDeadline: row.turn_deadline,
      winnerId: row.winner_id,
      winnerIds: winners.length || !row.winner_id ? winners : [row.winner_id],
      finishReason: row.finish_reason,
      matchNumber: row.match_number ?? 1,
      rematchVotes: parseIds(row.rematch_votes),
      rematchProposal: parseRematch(row.rematch_proposal),
      series: parseSeries(row.series),
      timeoutProposal: parseProposal(row.timeout_proposal),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}

function parseIds(json: string | null | undefined): string[] {
  try {
    const v = JSON.parse(json ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function parseProposal(json: string | null | undefined): TimeoutProposal | null {
  if (!json) return null;
  try {
    const v = JSON.parse(json) as TimeoutProposal;
    return typeof v?.seconds === 'number' && Array.isArray(v.accepted) ? v : null;
  } catch {
    return null;
  }
}

function parseRematch(json: string | null | undefined): RematchProposal | null {
  if (!json) return null;
  try {
    const v = JSON.parse(json) as RematchProposal;
    return v?.config && typeof v.by === 'string' && Array.isArray(v.accepted) ? v : null;
  } catch {
    return null;
  }
}

function parseSeries(json: string | null | undefined): Record<string, number> {
  try {
    const v = JSON.parse(json ?? '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function toMove(row: MoveRow): MoveRecord {
  return {
    roomId: row.room_id,
    turnNumber: row.turn_number,
    playerId: row.player_id,
    move: JSON.parse(row.payload),
    createdAt: row.created_at,
  };
}

function toChat(row: ChatRow): ChatMessage {
  return {
    id: row.id,
    roomId: row.room_id,
    playerId: row.player_id,
    text: row.text,
    createdAt: row.created_at,
  };
}
