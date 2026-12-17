import type { ChatMessage, GameId, MoveOutcome, MoveRecord, NotificationPayload, Room } from './types.ts';

/**
 * Protocolo WebSocket.
 *
 * Canal do Dashboard: `GET /api/dashboard/notifications?token=...`
 *   servidor → cliente: DashboardServerMessage
 *
 * Canal da sala: `GET /api/rooms/:id/ws?token=...`
 *   cliente → servidor: RoomClientMessage (sinalização WebRTC)
 *   servidor → cliente: RoomServerMessage
 */

export type DashboardServerMessage =
  | { type: 'hello'; playerId: string }
  | { type: 'notification'; payload: NotificationPayload }
  /** Nova mensagem de chat em qualquer sala do jogador (contador do botão de conversa). */
  | { type: 'chat'; message: ChatMessage; gameId: GameId };

/** Sinalização WebRTC repassada às cegas pelo servidor. */
export type RtcSignal =
  | { kind: 'offer'; sdp: string }
  | { kind: 'answer'; sdp: string }
  | { kind: 'ice'; candidate: RTCIceCandidateInitLike };

export interface RTCIceCandidateInitLike {
  candidate?: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: string | null;
}

export type RoomClientMessage =
  | { type: 'signal'; to: string; signal: RtcSignal }
  | { type: 'ping' };

export type RoomServerMessage =
  | { type: 'room'; room: Room }
  | { type: 'move'; move: MoveRecord }
  | { type: 'hidden-view'; view: unknown }
  | { type: 'presence'; online: string[] }
  | { type: 'chat'; message: ChatMessage }
  | { type: 'signal'; from: string; signal: RtcSignal }
  | { type: 'pong' }
  | { type: 'error'; message: string };

/** Mensagens trocadas diretamente entre peers via WebRTC DataChannel. */
export type PeerMessage =
  | { type: 'move'; move: MoveRecord; outcome: MoveOutcome }
  | { type: 'hello'; playerId: string };
