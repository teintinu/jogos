import { isWinner, type PlayerPublic, type Room } from '@jogos/shared';
import type { ReactNode } from 'react';
import { assignSeats, type SeatSlot } from './seat-layout';

/** Ancoragem de cada assento na moldura da mesa (ver `seat-layout.ts`). */
const SLOT_CLASS: Record<SeatSlot, string> = {
  bl: 'bottom-0 left-0 items-start',
  tl: 'top-0 left-0 items-start',
  tr: 'top-0 right-0 items-end',
  br: 'bottom-0 right-0 items-end',
  lm: 'left-0 top-1/2 -translate-y-1/2 items-start',
  rm: 'right-0 top-1/2 -translate-y-1/2 items-end',
  tm: 'left-1/2 top-0 -translate-x-1/2 items-center',
  bm: 'left-1/2 bottom-0 -translate-x-1/2 items-center',
  l25: 'left-0 top-[25%] -translate-y-1/2 items-start',
  l75: 'left-0 top-[75%] -translate-y-1/2 items-start',
  r25: 'right-0 top-[25%] -translate-y-1/2 items-end',
  r75: 'right-0 top-[75%] -translate-y-1/2 items-end',
  t25: 'left-[25%] top-0 -translate-x-1/2 items-center',
  t75: 'left-[75%] top-0 -translate-x-1/2 items-center',
  b25: 'left-[25%] bottom-0 -translate-x-1/2 items-center',
  b75: 'left-[75%] bottom-0 -translate-x-1/2 items-center',
};

const AVATAR_COLORS = [
  'bg-sky-400',
  'bg-rose-400',
  'bg-amber-400',
  'bg-emerald-400',
  'bg-violet-400',
  'bg-cyan-400',
  'bg-orange-400',
  'bg-lime-400',
];

export interface SeatRingProps {
  room: Room;
  me: PlayerPublic;
  /** Ids de quem pode agir agora — ganham o destaque animado (jogadas simultâneas: vários). */
  active?: string[];
  /** Equipe do jogador (0 = minha) — ativa a mesa em duplas: minha equipe à esquerda. */
  team?: (playerId: string) => number | undefined;
  /** Informação do jogo sob o nome (cartas, pontos, vidas…). */
  extra?: (playerId: string) => ReactNode;
  /** Classes do conteúdo (largura máxima, espaçamento…). */
  contentClassName?: string;
  children: ReactNode;
}

/**
 * Moldura da mesa: desenha os avatares nos cantos/laterais ao redor do conteúdo do jogo.
 * A camada de assentos não intercepta cliques (`pointer-events-none`).
 */
export function SeatRing(props: SeatRingProps) {
  const { room, me, active = [], team, extra, children } = props;
  const seats = assignSeats(room.players, me.id, team);
  const activeSet = new Set(active);

  return (
    <div className="relative w-full">
      <div className="pointer-events-none absolute inset-0 z-10">
        {seats.map(({ playerId, slot }) => {
          const index = room.players.findIndex((p) => p.id === playerId);
          const player = room.players[index];
          if (!player) return null;
          return (
            <SeatChip
              key={playerId}
              player={player}
              className={SLOT_CLASS[slot]}
              color={AVATAR_COLORS[index % AVATAR_COLORS.length] ?? 'bg-sky-400'}
              isMe={playerId === me.id}
              active={activeSet.has(playerId)}
              winner={room.status === 'finished' && isWinner(room, playerId)}
              extra={extra?.(playerId)}
            />
          );
        })}
      </div>
      <div
        className={`flex w-full flex-col items-center gap-2.5 pt-14 pb-14 ${props.contentClassName ?? ''}`}
      >
        {children}
      </div>
    </div>
  );
}

/** Ids do assento que está na vez (para `active` do `SeatRing`). `-1` = partida terminada. */
export function activeSeat(room: Room, seat: number): string[] {
  const id = room.players[seat]?.id;
  return id ? [id] : [];
}

function SeatChip(props: {
  player: PlayerPublic;
  className: string;
  color: string;
  isMe: boolean;
  active: boolean;
  winner: boolean;
  extra?: ReactNode;
}) {
  const initial = Array.from(props.player.name.trim())[0]?.toUpperCase() ?? '?';
  return (
    <div className={`absolute flex w-20 flex-col gap-px ${props.className}`}>
      <span className="relative grid size-8 place-items-center">
        <span
          className={`grid size-8 place-items-center rounded-full text-sm font-bold text-felt-950 shadow-md ring-2 transition ${props.color} ${
            props.active
              ? 'animate-seat-glow ring-brass-400'
              : props.isMe
                ? 'ring-brass-500/80'
                : 'ring-felt-800'
          }`}
          title={props.player.name}
        >
          {initial}
        </span>
        {props.active && (
          <span className="pointer-events-none absolute -inset-1 animate-seat-orbit rounded-full border-2 border-dashed border-brass-400/90" />
        )}
        {props.winner && (
          <span className="absolute -top-2 -right-1.5 text-xs" aria-label="vencedor">
            🏆
          </span>
        )}
      </span>
      <span
        className={`max-w-full truncate text-[10px] leading-tight ${
          props.active ? 'font-semibold text-brass-400' : 'text-cream-200'
        }`}
      >
        {props.player.name}
        {props.isMe && ' (você)'}
      </span>
      {props.extra != null && props.extra !== '' && (
        <span className="max-w-full text-center text-[10px] leading-[1.15] text-cream-300">
          {props.extra}
        </span>
      )}
    </div>
  );
}
