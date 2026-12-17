import type { DashboardServerMessage, RoomServerMessage } from '@jogos/shared';

/** Qualquer coisa capaz de enviar texto (ServerWebSocket do Bun, mocks de teste...). */
export interface Sendable {
  send(data: string): unknown;
}

/**
 * Registro em memória das conexões WebSocket abertas.
 * Mantido propositalmente simples: uma instância de servidor. Para escalar horizontalmente,
 * troque por Redis pub/sub mantendo esta mesma interface.
 */
export class RealtimeHub {
  private dashboards = new Map<string, Map<string, Sendable>>(); // playerId → (connId → socket)
  private rooms = new Map<string, Map<string, { playerId: string; socket: Sendable }>>(); // roomId → (connId → ...)

  // ---- Dashboard -------------------------------------------------------
  addDashboard(playerId: string, connId: string, socket: Sendable) {
    let conns = this.dashboards.get(playerId);
    if (!conns) {
      conns = new Map();
      this.dashboards.set(playerId, conns);
    }
    conns.set(connId, socket);
  }

  removeDashboard(playerId: string, connId: string) {
    const conns = this.dashboards.get(playerId);
    conns?.delete(connId);
    if (conns && conns.size === 0) this.dashboards.delete(playerId);
  }

  /** Retorna true se entregou para ao menos uma conexão aberta. */
  sendDashboard(playerId: string, msg: DashboardServerMessage): boolean {
    const conns = this.dashboards.get(playerId);
    if (!conns?.size) return false;
    const data = JSON.stringify(msg);
    for (const s of conns.values()) s.send(data);
    return true;
  }

  // ---- Salas -----------------------------------------------------------
  joinRoom(roomId: string, playerId: string, connId: string, socket: Sendable) {
    let conns = this.rooms.get(roomId);
    if (!conns) {
      conns = new Map();
      this.rooms.set(roomId, conns);
    }
    conns.set(connId, { playerId, socket });
  }

  leaveRoom(roomId: string, connId: string) {
    const conns = this.rooms.get(roomId);
    conns?.delete(connId);
    if (conns && conns.size === 0) this.rooms.delete(roomId);
  }

  onlineInRoom(roomId: string): string[] {
    const conns = this.rooms.get(roomId);
    return conns ? [...new Set([...conns.values()].map((c) => c.playerId))] : [];
  }

  broadcastRoom(roomId: string, msg: RoomServerMessage, exceptPlayerId?: string) {
    const conns = this.rooms.get(roomId);
    if (!conns) return;
    const data = JSON.stringify(msg);
    for (const c of conns.values()) if (c.playerId !== exceptPlayerId) c.socket.send(data);
  }

  sendRoomPlayer(roomId: string, playerId: string, msg: RoomServerMessage): boolean {
    const conns = this.rooms.get(roomId);
    if (!conns) return false;
    const data = JSON.stringify(msg);
    let sent = false;
    for (const c of conns.values()) {
      if (c.playerId === playerId) {
        c.socket.send(data);
        sent = true;
      }
    }
    return sent;
  }
}
