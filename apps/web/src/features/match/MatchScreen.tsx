import {
  getCatalogEntry,
  isActivePlayer,
  isWinner,
  type MoveOutcome,
  type MoveRecord,
  type PlayerPublic,
  type Room,
} from '@jogos/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { db } from '../../db';
import { GameCatalog } from '../../games/registry';
import { ApiError, api } from '../../lib/api';
import { useMatchConnection } from '../../lib/match-connection';
import { inviteUrl } from '../../lib/router';
import { markRead, queueMove, refreshRoom, saveHiddenView, upsertRoom } from '../../lib/sync';
import { showToast, warnMove } from '../../lib/toast';
import { ChangeGameModal } from './ChangeGameModal';
import { ContinuePanel } from './ContinuePanel';
import { MatchHeader, TimeoutProposalBanner } from './MatchHeader';

export function MatchScreen({ roomId, me }: { roomId: string; me: PlayerPublic }) {
  const match = useLiveQuery(() => db.matches.get(roomId), [roomId]);
  const [remoteRoom, setRemoteRoom] = useState<Room | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    setLoadError(null);
    api
      .getRoom(roomId)
      .then(async (room) => {
        setRemoteRoom(room);
        if (room.players.some((p) => p.id === me.id)) await upsertRoom(room);
      })
      .catch((err) => {
        if (err instanceof ApiError)
          setLoadError(err.status === 404 ? 'Sala não encontrada.' : err.message);
        // erro de rede: segue com o que houver no IndexedDB (offline-first)
      });
    void markRead(roomId);
  }, [roomId, me.id]);

  const room = match?.room ?? remoteRoom;
  if (!room) {
    return <p className="mt-6 text-center text-cream-300">{loadError ?? 'Carregando partida…'}</p>;
  }
  if (!room.players.some((p) => p.id === me.id)) {
    return <JoinPanel room={room} />;
  }
  return <ActiveMatch room={room} me={me} hiddenView={match?.hiddenView ?? null} />;
}

function JoinPanel({ room }: { room: Room }) {
  const game = getCatalogEntry(room.gameId);
  const [busy, setBusy] = useState(false);
  const host = room.players[0]?.name ?? 'Alguém';
  const join = async () => {
    setBusy(true);
    try {
      await upsertRoom(await api.joinRoom(room.id));
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mx-auto mt-6 max-w-sm space-y-2.5 text-center">
      <p className="text-6xl" aria-hidden>
        {game.emoji}
      </p>
      <h2 className="font-display text-2xl text-cream-50">{game.name}</h2>
      {room.status === 'waiting' ? (
        <>
          <p className="text-cream-300">
            <strong className="text-cream-100">{host}</strong> convidou você para uma partida{' '}
            {room.mode === 'sync' ? 'online' : 'por turnos'}.
          </p>
          <button type="button" className="btn-primary w-full" disabled={busy} onClick={join}>
            Entrar na partida
          </button>
        </>
      ) : (
        <p className="text-cream-300">Esta partida já começou ou terminou.</p>
      )}
    </div>
  );
}

function ActiveMatch({
  room,
  me,
  hiddenView,
}: {
  room: Room;
  me: PlayerPublic;
  hiddenView: unknown;
}) {
  const game = getCatalogEntry(room.gameId);
  const GameModule = GameCatalog[room.gameId];
  const moves = useLiveQuery(
    () => db.moves.where('roomId').equals(room.id).sortBy('turnNumber'),
    [room.id],
    [] as MoveRecord[],
  );
  const { transport, online, sendPeer } = useMatchConnection(room, me.id);
  const isMyTurn = isActivePlayer(room, me.id);

  // Jogos de informação oculta: garante a visão inicial mesmo sem WS.
  useEffect(() => {
    if (game.kind !== 'hidden-info' || room.status === 'waiting' || hiddenView) return;
    api
      .hiddenView(room.id)
      .then((v) => saveHiddenView(room.id, v))
      .catch(() => {});
  }, [game.kind, room.id, room.status, hiddenView]);

  const submitMove = useCallback(
    (move: unknown, outcome: MoveOutcome) => {
      const record: MoveRecord = {
        roomId: room.id,
        turnNumber: room.turnNumber + 1,
        playerId: me.id,
        move,
        createdAt: Date.now(),
      };
      // 1) P2P instantâneo (se aberto)  2) IndexedDB + outbox → servidor (persistência/fallback)
      sendPeer({ type: 'move', move: record, outcome });
      void queueMove(record, outcome);
    },
    [room.id, room.turnNumber, me.id, sendPeer],
  );

  const sendAction = useCallback(
    async (action: unknown) => {
      let res: Awaited<ReturnType<typeof api.hiddenAction>>;
      try {
        res = await api.hiddenAction(room.id, action);
      } catch (err) {
        // jogada recusada pelo servidor (regra do jogo, fora da vez…) → toast para todos os jogos
        warnMove(err instanceof ApiError ? err.message : 'Sem conexão — a jogada não foi enviada');
        throw err;
      }
      await saveHiddenView(room.id, res.view);
      await upsertRoom(res.room);
    },
    [room.id],
  );

  const onExpire = useCallback(() => {
    // No modo síncrono o peer reivindica o W.O.; no assíncrono o servidor varre sozinho.
    if (room.mode !== 'sync' || room.status !== 'active' || isActivePlayer(room, me.id)) return;
    setTimeout(() => {
      api
        .claimTimeout(room.id)
        .then((r) => upsertRoom(r))
        .catch(() => refreshRoom(room.id).catch(() => {}));
    }, 1500);
  }, [room, me.id]);

  return (
    <div className="space-y-2">
      <MatchHeader room={room} me={me} online={online} transport={transport} onExpire={onExpire} />
      <TimeoutProposalBanner room={room} me={me} />
      {room.status === 'waiting' && <InviteBox room={room} meId={me.id} />}
      {room.status === 'finished' && <ResultBanner room={room} meId={me.id} />}
      {room.status === 'finished' && <ContinuePanel room={room} meId={me.id} />}
      {(room.matchNumber ?? 1) > 1 && room.status !== 'finished' && <SeriesLine room={room} />}

      {room.status !== 'waiting' && !GameModule && (
        <p className="text-center text-clay-400">
          Este jogo não está disponível nesta versão do app.
        </p>
      )}
      {room.status !== 'waiting' && GameModule && (
        <Suspense fallback={<p className="text-center text-cream-300">Carregando {game.name}…</p>}>
          <GameModule
            key={room.matchNumber ?? 1}
            room={room}
            me={me}
            isMyTurn={isMyTurn}
            moves={moves}
            submitMove={submitMove}
            hiddenView={hiddenView ?? null}
            sendAction={sendAction}
          />
        </Suspense>
      )}

      {room.status !== 'finished' && <ResignButton roomId={room.id} />}
    </div>
  );
}

function InviteBox({ room, meId }: { room: Room; meId: string }) {
  const url = inviteUrl(room.id);
  const [picker, setPicker] = useState(false);
  const game = getCatalogEntry(room.gameId);
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'Bora jogar?', url });
      else {
        await navigator.clipboard.writeText(url);
        showToast('Link copiado!');
      }
    } catch {
      /* cancelado */
    }
  };
  return (
    <div className="space-y-3 rounded-2xl border border-dashed border-brass-500/50 p-3 text-center">
      <p className="text-cream-200">
        Aguardando jogadores ({room.players.length}/{room.maxPlayers}) para {game.emoji}{' '}
        <strong>{game.name}</strong>. Envie este link:
      </p>
      <code className="block break-all rounded-lg bg-felt-950 p-2 text-sm text-cream-100">
        {url}
      </code>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className="btn-primary" onClick={share}>
          Compartilhar convite
        </button>
        {room.createdBy === meId && (
          <button type="button" className="btn-ghost" onClick={() => setPicker(true)}>
            🎲 Trocar de jogo
          </button>
        )}
      </div>
      {picker && <ChangeGameModal room={room} purpose="waiting" onClose={() => setPicker(false)} />}
    </div>
  );
}

function ResultBanner({ room, meId }: { room: Room; meId: string }) {
  const won = isWinner(room, meId);
  const draw = !room.winnerIds?.length && room.winnerId === null;
  const solo = room.players.length === 1;
  const drawLabel = solo
    ? room.finishReason === 'timeout'
      ? 'Tempo esgotado!'
      : 'Partida encerrada'
    : 'Empate';
  const names = room.players.filter((p) => isWinner(room, p.id)).map((p) => p.name);
  const reason =
    room.finishReason === 'timeout'
      ? ' por tempo'
      : room.finishReason === 'resign'
        ? ' por desistência'
        : '';
  return (
    <div
      className={`rounded-xl px-3 py-2 text-center font-display text-lg ${
        won
          ? 'bg-brass-500/20 text-brass-400'
          : draw
            ? 'bg-felt-800 text-cream-100'
            : 'bg-clay-600/20 text-clay-400'
      }`}
    >
      {won ? `🏆 Você venceu${reason}!` : draw ? drawLabel : `Você perdeu${reason}`}
      {!draw && names.length > 0 && (
        <span className="mt-1 block font-sans text-sm text-cream-300">
          Vencedores: {names.join(', ')}
        </span>
      )}
    </div>
  );
}

function ResignButton({ roomId }: { roomId: string }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <div className="text-center">
        <button type="button" className="btn-ghost text-sm" onClick={() => setConfirming(true)}>
          Desistir
        </button>
      </div>
    );
  }
  return (
    <div className="flex justify-center gap-2 text-sm">
      <span className="self-center text-cream-300">Desistir mesmo?</span>
      <button
        type="button"
        className="btn-ghost text-clay-400"
        onClick={() => api.resign(roomId).then((r) => upsertRoom(r, { force: true }))}
      >
        Sim, desistir
      </button>
      <button type="button" className="btn-ghost" onClick={() => setConfirming(false)}>
        Cancelar
      </button>
    </div>
  );
}

function SeriesLine({ room }: { room: Room }) {
  return (
    <p className="text-center text-xs text-cream-300">
      Partida {room.matchNumber} nesta sala · placar:{' '}
      {room.players.map((p) => `${p.name} ${room.series?.[p.id] ?? 0}`).join(' · ')}
    </p>
  );
}
