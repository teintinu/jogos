import { getCatalogEntry, isActivePlayer, type PlayerPublic, type Room, TURN_TIMEOUT_OPTIONS } from '@jogos/shared';
import { useEffect, useRef, useState } from 'react';
import { formatRemaining, LiveTurnCountdown } from '../../components/Countdown';
import { HeaderActions, HeaderTitle } from '../../components/HeaderSlot';
import { api } from '../../lib/api';
import type { Transport } from '../../lib/match-connection';
import { upsertRoom } from '../../lib/sync';
import { showToast } from '../../lib/toast';

const ALL_TIMES = [...TURN_TIMEOUT_OPTIONS.sync, ...TURN_TIMEOUT_OPTIONS.async];

export function timeLabel(seconds: number): string {
  const opt = ALL_TIMES.find((o) => o.seconds === seconds);
  if (opt) return opt.label;
  return formatRemaining(seconds * 1000);
}

/** Conteúdo da partida no header único do app: jogo, jogadores, status, relógio e ações. */
export function MatchHeader(props: {
  room: Room;
  me: PlayerPublic;
  online: string[];
  transport: Transport;
  onExpire: () => void;
}) {
  const { room, me, online, transport } = props;
  const game = getCatalogEntry(room.gameId);
  const variant = game.variants.find((v) => v.id === room.variant)?.name;
  const myTurn = isActivePlayer(room, me.id);
  const active = room.activePlayerIds ?? [];

  return (
    <>
      <HeaderTitle>
        <span className="text-xl" aria-hidden>
          {game.emoji}
        </span>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-semibold text-cream-50">
            {game.name}
            {variant && game.variants.length > 1 && <span className="font-normal text-cream-300"> · {variant}</span>}
          </p>
          <p className="flex gap-x-2 overflow-x-auto whitespace-nowrap text-xs text-cream-300 [scrollbar-width:none]">
            {room.status === 'active' && (
              <span className={myTurn ? 'font-semibold text-brass-400' : ''}>{myTurn ? 'Sua vez' : 'Aguardando'} ·</span>
            )}
            {room.status === 'waiting' && <span>Aguardando jogadores ·</span>}
            {room.status === 'finished' && <span>Encerrada ·</span>}
            {room.players.map((p) => (
              <span key={p.id} className={active.includes(p.id) ? 'text-brass-400' : ''}>
                <span className={`mr-0.5 inline-block size-1.5 rounded-full align-middle ${online.includes(p.id) ? 'bg-emerald-400' : 'bg-zinc-500'}`} />
                {p.id === me.id ? 'você' : p.name}
              </span>
            ))}
          </p>
        </div>
      </HeaderTitle>
      <HeaderActions>
        <TransportDot transport={transport} />
        {room.status !== 'finished' && <TimeMenu room={room} me={me} myTurn={myTurn} onExpire={props.onExpire} />}
      </HeaderActions>
    </>
  );
}

function TransportDot({ transport }: { transport: Transport }) {
  const map: Record<Transport, [string, string]> = {
    p2p: ['P2P', 'text-emerald-300'],
    server: ['srv', 'text-sky-300'],
    offline: ['off', 'text-zinc-400'],
  };
  const [label, cls] = map[transport];
  return (
    <span className={`text-[10px] uppercase ${cls}`} title={`Conexão: ${transport}`}>
      {label}
    </span>
  );
}

/** Relógio do turno; ao tocar, abre a troca do limite de tempo por jogada. */
function TimeMenu({
  room,
  me,
  myTurn,
  onExpire,
}: {
  room: Room;
  me: PlayerPublic;
  myTurn: boolean;
  onExpire: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const propose = async (seconds: number | null) => {
    setBusy(true);
    try {
      await upsertRoom(await api.proposeTimeout(room.id, seconds), { force: true });
      setOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };
  const pending = room.timeoutProposal;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-1 rounded-lg p-0.5 hover:bg-felt-800 ${pending ? 'ring-1 ring-brass-400' : ''}`}
        title={`Tempo para a próxima jogada (limite de tempo por jogada: ${timeLabel(room.turnTimeoutSec)}) — tocar para mudar`}
      >
        {room.status === 'active' && room.turnDeadline ? (
          <LiveTurnCountdown
            deadline={room.turnDeadline}
            totalSec={room.turnTimeoutSec}
            mine={myTurn}
            onExpire={onExpire}
            compact
          />
        ) : (
          <span className="px-1.5 text-sm text-cream-200">⏱ {timeLabel(room.turnTimeoutSec)}</span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-40 mt-1 w-60 rounded-xl border border-felt-600 bg-felt-900 p-2 text-sm shadow-2xl">
          <p className="mb-1 text-xs text-cream-300">
            Limite de tempo por jogada: <strong className="text-cream-100">{timeLabel(room.turnTimeoutSec)}</strong>. Mudar (todos
            precisam aceitar):
          </p>
          <div className="grid grid-cols-2 gap-1">
            {ALL_TIMES.map((o) => (
              <button
                key={o.seconds}
                type="button"
                disabled={busy || o.seconds === room.turnTimeoutSec}
                onClick={() => propose(o.seconds)}
                className={`rounded-lg px-2 py-1 text-left text-xs ${
                  pending?.seconds === o.seconds ? 'bg-brass-500/30 text-cream-50' : 'bg-felt-800 text-cream-200 hover:bg-felt-700'
                } disabled:opacity-40`}
              >
                {timeLabel(o.seconds)}
              </button>
            ))}
          </div>
          {pending && pending.accepted.includes(me.id) && (
            <button type="button" disabled={busy} onClick={() => propose(null)} className="mt-2 w-full text-xs text-clay-400">
              Cancelar proposta de {timeLabel(pending.seconds)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Aviso visível quando alguém propõe mudar o limite de tempo por jogada. */
export function TimeoutProposalBanner({ room, me }: { room: Room; me: PlayerPublic }) {
  const [busy, setBusy] = useState(false);
  const p = room.timeoutProposal;
  if (!p || room.status === 'finished') return null;
  const by = room.players.find((x) => x.id === p.by)?.name ?? '?';
  const waiting = room.players.filter((x) => !p.accepted.includes(x.id)).map((x) => x.name);
  const mine = p.accepted.includes(me.id);
  const answer = async (accept: boolean) => {
    setBusy(true);
    try {
      await upsertRoom(await api.proposeTimeout(room.id, accept ? p.seconds : null), { force: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl bg-brass-500/15 px-3 py-1.5 text-sm text-cream-100">
      <span>
        ⏱ {p.by === me.id ? 'Você propôs' : `${by} propõe`} mudar o limite de tempo por jogada para <strong>{timeLabel(p.seconds)}</strong>
        {mine && waiting.length > 0 && <span className="text-cream-300"> — aguardando {waiting.join(', ')}</span>}
      </span>
      {!mine && (
        <span className="flex gap-1">
          <button type="button" className="rounded-lg bg-brass-500 px-2 py-0.5 text-felt-950" disabled={busy} onClick={() => answer(true)}>
            Aceitar
          </button>
          <button type="button" className="rounded-lg px-2 py-0.5 text-cream-200 hover:bg-felt-800" disabled={busy} onClick={() => answer(false)}>
            Recusar
          </button>
        </span>
      )}
    </div>
  );
}
