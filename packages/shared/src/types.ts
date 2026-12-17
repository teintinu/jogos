/**
 * Tipos de domínio compartilhados entre backend (Elysia) e frontend (React).
 * Regra: este pacote não tem dependências de runtime — apenas tipos e dados estáticos.
 */

export type GameId =
  // informação perfeita (regras no cliente, servidor = fila de mensagens)
  | 'tictactoe'
  | 'connect4'
  | 'checkers'
  | 'reversi'
  | 'gomoku'
  | 'morris'
  | 'go'
  | 'dots'
  | 'chess'
  // servidor autoritativo (informação oculta, aleatoriedade ou jogadas simultâneas)
  | 'truco'
  | 'battleship'
  | 'rps'
  | 'wordduel'
  | 'stop'
  | 'hearts'
  | 'sueca'
  | 'bisca'
  | 'escopa'
  | 'fourcolors'
  | 'maumau'
  | 'burro'
  | 'pife'
  | 'buraco'
  | 'tranca'
  | 'backgammon'
  | 'ludo'
  | 'ranks'
  | 'werewolf'
  | 'spy'
  | 'poker'
  // puzzles (servidor autoritativo; sozinho ou duelo de tela dividida)
  | 'arrows'
  | 'rings'
  | 'lights'
  | 'jugs'
  | 'differences'
  | 'simon'
  | 'blocks'
  | 'mirror';

/**
 * Categoria arquitetural do jogo (ver AGENTS.md › Mecânicas de Backend).
 * - perfect-info: o servidor só enfileira jogadas; regras e replay no cliente.
 * - hidden-info: estado autoritativo no servidor (cartas ocultas, dados, jogadas simultâneas).
 */
export type GameKind = 'perfect-info' | 'hidden-info';

/** sync = online em tempo real (WebRTC); async = por turnos com persistência e Push. */
export type SyncMode = 'sync' | 'async';

export type RoomStatus = 'waiting' | 'active' | 'finished';

export type FinishReason = 'normal' | 'timeout' | 'resign' | 'draw';

/** Status de uma partida do ponto de vista de UM jogador (usado no Dashboard). */
export type MatchViewStatus = 'YOUR_TURN' | 'OPPONENT_TURN' | 'WAITING_PLAYERS' | 'FINISHED';

export interface PlayerPublic {
  id: string;
  name: string;
}

export interface RoomConfig {
  gameId: GameId;
  mode: SyncMode;
  /** Tempo limite por jogada em segundos. */
  turnTimeoutSec: number;
  /** Id da variante de regras (ver catálogo). */
  variant: string;
  /** Número de lugares (entre minPlayers e maxPlayers do catálogo). Padrão: minPlayers. */
  seats?: number;
}

export interface Room extends Omit<RoomConfig, 'seats'> {
  id: string;
  status: RoomStatus;
  createdBy: string;
  /** Ordem de assento dos jogadores. */
  players: PlayerPublic[];
  /** Lugares da sala; a partida começa quando players.length === maxPlayers. */
  maxPlayers: number;
  /** Primeiro jogador ativo (compatibilidade). Prefira `activePlayerIds`. */
  currentPlayerId: string | null;
  /** Jogadores que podem agir agora (vários em jogadas simultâneas). */
  activePlayerIds: string[];
  turnNumber: number;
  /** Epoch ms em que o turno atual expira (null quando não ativo). */
  turnDeadline: number | null;
  /** Primeiro vencedor (compatibilidade). Prefira `winnerIds`. */
  winnerId: string | null;
  /** Vencedores (duplas têm 2+; vazio = empate). */
  winnerIds: string[];
  finishReason: FinishReason | null;
  /** Nº da partida nesta sala (aumenta a cada revanche). */
  matchNumber: number;
  /** Quem já aceitou "jogar de novo" após o fim (= `rematchProposal.accepted`). */
  rematchVotes: string[];
  /** Convite para continuar jogando nesta sala (mesmo jogo ou outro), com quem já aceitou. */
  rematchProposal: RematchProposal | null;
  /** Vitórias acumuladas por jogador nesta sala (placar da série). */
  series: Record<string, number>;
  /** Proposta de novo limite de tempo por jogada (vale quando todos aceitarem). */
  timeoutProposal: TimeoutProposal | null;
  createdAt: number;
  updatedAt: number;
}

/**
 * Mensagem de jogada de jogos de informação perfeita.
 * O servidor NÃO valida a regra do jogo — apenas ordem (turnNumber) e quem joga.
 */
export interface MoveRecord<M = unknown> {
  roomId: string;
  turnNumber: number;
  playerId: string;
  move: M;
  createdAt: number;
}

/** O cliente que fez a jogada declara o próximo estado de turno. */
export type MoveOutcome =
  | { kind: 'next'; nextPlayerId: string }
  | { kind: 'finished'; winnerId: string | null; reason?: FinishReason };

export interface SubmitMoveBody<M = unknown> {
  turnNumber: number;
  move: M;
  outcome: MoveOutcome;
}

/** Payload mínimo de notificação (WS do Dashboard e Web Push). */
export interface NotificationPayload {
  roomId: string;
  gameId: GameId;
  status: MatchViewStatus;
  turnDeadline?: number | null;
  /** Mensagem humana opcional (ex.: "Seu tempo está acabando"). */
  message?: string;
}

export interface RegisterPlayerResponse {
  player: PlayerPublic;
  /** Token secreto do jogador; enviar como `Authorization: Bearer <token>`. */
  token: string;
}

export interface TimeoutProposal {
  seconds: number;
  by: string;
  accepted: string[];
}

/** Configuração de jogo que pode mudar entre partidas da mesma sala (os lugares não mudam). */
export type GameConfig = Omit<RoomConfig, 'seats'>;

export interface RematchProposal {
  by: string;
  config: GameConfig;
  accepted: string[];
}

export interface ChatMessage {
  id: number;
  roomId: string;
  playerId: string;
  text: string;
  createdAt: number;
}

export function isActivePlayer(room: Room, playerId: string): boolean {
  if (room.status !== 'active') return false;
  return room.activePlayerIds?.length
    ? room.activePlayerIds.includes(playerId)
    : room.currentPlayerId === playerId;
}

export function isWinner(room: Room, playerId: string): boolean {
  return room.winnerIds?.length ? room.winnerIds.includes(playerId) : room.winnerId === playerId;
}

/** Há convite para continuar jogando que este jogador ainda não aceitou? */
export function hasPendingInvite(room: Room, playerId: string): boolean {
  const p = room.rematchProposal;
  return room.status === 'finished' && !!p && !p.accepted.includes(playerId);
}

export function matchViewStatus(room: Room, playerId: string): MatchViewStatus {
  // convite pendente para continuar jogando = ação esperada deste jogador
  if (hasPendingInvite(room, playerId)) return 'YOUR_TURN';
  if (room.status === 'finished') return 'FINISHED';
  if (room.status === 'waiting') return 'WAITING_PLAYERS';
  return isActivePlayer(room, playerId) ? 'YOUR_TURN' : 'OPPONENT_TURN';
}
