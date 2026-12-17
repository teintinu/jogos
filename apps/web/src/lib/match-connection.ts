import {
  getCatalogEntry,
  type PeerMessage,
  type Room,
  type RoomClientMessage,
  type RoomServerMessage,
} from '@jogos/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { db } from '../db';
import { wsUrl } from './api';
import { receiveChat } from './chat';
import { PeerLink } from './rtc';
import { applyMoveLocally, pullMoves, saveHiddenView, upsertRoom } from './sync';

export type Transport = 'p2p' | 'server' | 'offline';

/**
 * Conexão de uma partida aberta:
 *  - WS da sala (`/api/rooms/:id/ws`): estado da sala, jogadas, visão oculta, presença e sinalização.
 *  - WebRTC DataChannel (modo síncrono, informação perfeita): jogadas P2P instantâneas.
 */
export function useMatchConnection(room: Room | undefined, me: string) {
  const roomId = room?.id;
  const gameIdRef = useRef(room?.gameId);
  gameIdRef.current = room?.gameId;
  const [wsOpen, setWsOpen] = useState(false);
  const [p2pOpen, setP2pOpen] = useState(false);
  const [online, setOnline] = useState<string[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const linkRef = useRef<PeerLink | null>(null);

  const opponentId = room?.players.find((p) => p.id !== me)?.id;
  const wantsP2p =
    !!room &&
    room.mode === 'sync' &&
    room.status === 'active' &&
    getCatalogEntry(room.gameId).kind === 'perfect-info' &&
    room.players.length === 2;

  const sendWs = useCallback((msg: RoomClientMessage) => {
    const ws = wsRef.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  }, []);

  const onPeerMessage = useCallback((msg: PeerMessage) => {
    if (msg.type === 'move') void applyMoveLocally(msg.move, msg.outcome);
  }, []);

  const ensureLink = useCallback(
    (peerId: string) => {
      if (linkRef.current && linkRef.current.peerId === peerId) return linkRef.current;
      linkRef.current?.close();
      linkRef.current = new PeerLink(
        me,
        peerId,
        (signal) => sendWs({ type: 'signal', to: peerId, signal }),
        onPeerMessage,
        setP2pOpen,
      );
      return linkRef.current;
    },
    [me, sendWs, onPeerMessage],
  );

  // ---- WebSocket da sala --------------------------------------------------
  useEffect(() => {
    if (!roomId) return;
    let stopped = false;
    let retry = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      const ws = new WebSocket(wsUrl(`/rooms/${roomId}/ws`));
      wsRef.current = ws;
      ws.onopen = () => {
        retry = 0;
        setWsOpen(true);
        void pullMoves(roomId).catch(() => {});
      };
      ws.onmessage = (ev) => {
        let msg: RoomServerMessage;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        switch (msg.type) {
          case 'room':
            void upsertRoom(msg.room);
            break;
          case 'move':
            void db.moves.put(msg.move);
            break;
          case 'hidden-view':
            void saveHiddenView(roomId, msg.view);
            break;
          case 'presence':
            setOnline(msg.online);
            break;
          case 'chat':
            receiveChat(msg.message, gameIdRef.current);
            break;
          case 'signal': {
            // O peer que não inicia cria o link sob demanda; nova oferta = renegociação do zero.
            if (msg.signal.kind === 'offer' && linkRef.current) {
              linkRef.current.close();
              linkRef.current = null;
            }
            void ensureLink(msg.from).handleSignal(msg.signal);
            break;
          }
          case 'error':
            console.warn('[room ws]', msg.message);
            break;
        }
      };
      ws.onclose = (ev) => {
        setWsOpen(false);
        setOnline([]);
        if (stopped || ev.code === 4401 || ev.code === 4403) return;
        timer = setTimeout(connect, Math.min(15_000, 1000 * 2 ** retry++));
      };
    };
    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [roomId, ensureLink]);

  // ---- WebRTC (somente iniciador dispara; o outro responde na oferta) ------
  const opponentOnline = !!opponentId && online.includes(opponentId);
  useEffect(() => {
    if (!wantsP2p || !opponentId || !opponentOnline || !wsOpen) return;
    if (me < opponentId) ensureLink(opponentId);
  }, [wantsP2p, opponentId, opponentOnline, wsOpen, me, ensureLink]);

  useEffect(() => {
    if (wantsP2p) return;
    linkRef.current?.close();
    linkRef.current = null;
  }, [wantsP2p]);

  useEffect(
    () => () => {
      linkRef.current?.close();
      linkRef.current = null;
    },
    [],
  );

  const sendPeer = useCallback((msg: PeerMessage) => linkRef.current?.send(msg) ?? false, []);

  const transport: Transport = p2pOpen ? 'p2p' : wsOpen ? 'server' : 'offline';
  return { transport, online, opponentOnline, sendPeer };
}
