/**
 * Migrações incrementais. NUNCA edite uma migração já publicada — adicione uma nova no fim.
 * A versão aplicada fica em `PRAGMA user_version`.
 */
export const MIGRATIONS: string[] = [
  /* 1 — esquema inicial */ `
  CREATE TABLE players (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    token_hash  TEXT NOT NULL UNIQUE,
    created_at  INTEGER NOT NULL
  );

  CREATE TABLE rooms (
    id                TEXT PRIMARY KEY,
    game_id           TEXT NOT NULL,
    mode              TEXT NOT NULL CHECK (mode IN ('sync','async')),
    variant           TEXT NOT NULL,
    turn_timeout_sec  INTEGER NOT NULL,
    status            TEXT NOT NULL CHECK (status IN ('waiting','active','finished')),
    created_by        TEXT NOT NULL REFERENCES players(id),
    max_players       INTEGER NOT NULL,
    current_player_id TEXT,
    turn_number       INTEGER NOT NULL DEFAULT 0,
    turn_deadline     INTEGER,
    deadline_warned   INTEGER NOT NULL DEFAULT 0,
    winner_id         TEXT,
    finish_reason     TEXT,
    created_at        INTEGER NOT NULL,
    updated_at        INTEGER NOT NULL
  );
  CREATE INDEX idx_rooms_active_deadline ON rooms(status, turn_deadline);

  CREATE TABLE room_players (
    room_id   TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    player_id TEXT NOT NULL REFERENCES players(id),
    seat      INTEGER NOT NULL,
    joined_at INTEGER NOT NULL,
    PRIMARY KEY (room_id, player_id)
  );
  CREATE INDEX idx_room_players_player ON room_players(player_id);

  -- Fila persistida de jogadas (jogos de informação perfeita)
  CREATE TABLE moves (
    room_id     TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    turn_number INTEGER NOT NULL,
    player_id   TEXT NOT NULL,
    payload     TEXT NOT NULL,
    created_at  INTEGER NOT NULL,
    PRIMARY KEY (room_id, turn_number)
  );

  -- Estado oculto (jogos de informação oculta). Nunca exposto inteiro.
  CREATE TABLE hidden_states (
    room_id    TEXT PRIMARY KEY REFERENCES rooms(id) ON DELETE CASCADE,
    state      TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE push_subscriptions (
    endpoint   TEXT PRIMARY KEY,
    player_id  TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    p256dh     TEXT NOT NULL,
    auth       TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX idx_push_player ON push_subscriptions(player_id);
  `,
  /* 2 — múltiplos jogadores ativos, múltiplos vencedores, chat */ `
  ALTER TABLE rooms ADD COLUMN active_players TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE rooms ADD COLUMN winner_ids TEXT NOT NULL DEFAULT '[]';
  UPDATE rooms SET active_players = json_array(current_player_id) WHERE current_player_id IS NOT NULL;
  UPDATE rooms SET winner_ids = json_array(winner_id) WHERE winner_id IS NOT NULL;

  CREATE TABLE chat_messages (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id    TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    player_id  TEXT NOT NULL,
    text       TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX idx_chat_room ON chat_messages(room_id, id);
  `,
  /* 3 — revanche na mesma sala e placar da série */ `
  ALTER TABLE rooms ADD COLUMN match_number INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE rooms ADD COLUMN rematch_votes TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE rooms ADD COLUMN series TEXT NOT NULL DEFAULT '{}';
  `,
  /* 4 — troca do tempo por jogada durante a partida */ `
  ALTER TABLE rooms ADD COLUMN timeout_proposal TEXT;
  `,
  /* 5 — convite para continuar jogando (pode trocar de jogo) */ `
  ALTER TABLE rooms ADD COLUMN rematch_proposal TEXT;
  `,
];
