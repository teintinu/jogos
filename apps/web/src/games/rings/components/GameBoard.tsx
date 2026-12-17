import type { RingsProgress, RingsView } from '@jogos/shared';
import { useEffect, useRef } from 'react';
import { ErrorText, useAction, WaitingView } from '../../../components/GameKit';
import { warnMove } from '../../../lib/toast';
import type { GameModuleProps } from '../../types';
import { counterMotion, motionStyle, ringMotion, ringPosition } from '../logic/state';

function RingBoard(props: {
  view: RingsView;
  progress: RingsProgress | undefined;
  interactive: boolean;
  busy: boolean;
  onPick: (value: number) => void;
}) {
  const { view, progress, interactive, busy, onPick } = props;
  const pickedThrough = (progress?.next ?? 1) - 1;
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[22rem] select-none rounded-full bg-[radial-gradient(circle_at_center,#22392b_0%,#0b140f_72%)] shadow-inner ring-1 ring-felt-700">
      {view.puzzle.rings.map((ring) => {
        const spin = motionStyle(ringMotion(ring));
        const counter = motionStyle(counterMotion(ring));
        return (
          <div key={ring.index} className="pointer-events-none absolute inset-0" style={spin}>
            {ring.values.map((value, i) => {
              const pos = ringPosition(i, ring.values.length, ring.radius);
              const picked = value <= pickedThrough;
              return (
                <button
                  key={value}
                  type="button"
                  disabled={!interactive || busy}
                  onClick={() => onPick(value)}
                  aria-label={`Número ${value}${picked ? ' (já clicado)' : ''}`}
                  className={`pointer-events-auto absolute grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-[clamp(11px,3.2vw,15px)] font-bold leading-none transition ${
                    picked
                      ? 'text-brass-400/40'
                      : interactive
                        ? 'bg-felt-950/85 text-cream-50 shadow ring-1 ring-felt-600 enabled:hover:scale-110 enabled:hover:bg-brass-500 enabled:hover:text-felt-950'
                        : 'bg-felt-950/70 text-cream-200 ring-1 ring-felt-700'
                  } ${interactive && !picked ? 'cursor-pointer' : 'cursor-default'}`}
                  style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                >
                  <span className="inline-block" style={counter}>
                    {value}
                  </span>
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function Panel(props: {
  view: RingsView;
  playerId: string;
  name: string;
  isMe: boolean;
  interactive: boolean;
  busy: boolean;
  winner: boolean;
  status: string;
  onPick: (value: number) => void;
}) {
  const { view, playerId, name, isMe, interactive, busy, winner, status, onPick } = props;
  return (
    <section
      className={`flex min-w-0 flex-col gap-1.5 rounded-2xl border p-2 ${
        isMe ? 'border-brass-500/70 bg-felt-900' : 'border-felt-700 bg-felt-900/70'
      }`}
      aria-label={`Tabuleiro de ${name}`}
    >
      <header className="flex items-baseline justify-between gap-2 px-0.5">
        <span
          className={`truncate text-sm font-semibold ${isMe ? 'text-cream-50' : 'text-cream-200'}`}
        >
          {name}
          {isMe && <span className="font-normal text-cream-300"> (você)</span>}
          {winner && (
            <span className="ml-1" role="img" aria-label="venceu">
              🏆
            </span>
          )}
        </span>
        <span className="shrink-0 text-xs text-cream-300">{status}</span>
      </header>
      <RingBoard
        view={view}
        progress={view.progress[playerId]}
        interactive={interactive}
        busy={busy}
        onPick={onPick}
      />
    </section>
  );
}

export function GameBoard({ room, me, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as RingsView | null;
  const { act, busy, error } = useAction(sendAction);
  const mistakes = v?.progress[v.me]?.mistakes ?? 0;
  const previousMistakes = useRef(mistakes);

  useEffect(() => {
    if (mistakes > previousMistakes.current) {
      warnMove('Esse não é o próximo número — procure o seguinte na sequência');
    }
    previousMistakes.current = mistakes;
  }, [mistakes]);

  if (!v) return <WaitingView />;

  const order = [v.me, ...v.players.filter((p) => p !== v.me)];
  const solo = order.length === 1;
  const myProgress = v.progress[v.me];
  const count = v.puzzle.count;

  const pick = (value: number) => {
    if (room.status !== 'active' || v.winnerId || myProgress?.finished) return;
    void act({ type: 'pick', value });
  };

  return (
    <div className="w-full space-y-2">
      {!solo && (
        <p className="text-center text-xs text-cream-300">
          Mesmos anéis para os dois. Clique na sequência — quem terminar primeiro vence!
        </p>
      )}
      <div className={solo ? 'mx-auto w-full max-w-[22rem]' : 'grid gap-2 md:grid-cols-2'}>
        {order.map((playerId) => {
          const p = room.players.find((x) => x.id === playerId);
          const prog = v.progress[playerId];
          const next = prog?.next ?? 1;
          const finished = prog?.finished ?? false;
          const isMe = playerId === v.me;
          const done = Math.min(next - 1, count);
          return (
            <Panel
              key={playerId}
              view={v}
              playerId={playerId}
              name={p?.name ?? '?'}
              isMe={isMe}
              interactive={isMe && room.status === 'active' && !v.winnerId && !finished}
              busy={busy}
              winner={v.winnerId === playerId}
              status={
                finished
                  ? 'terminou!'
                  : `próximo: ${next} · ${done}/${count}${(prog?.mistakes ?? 0) > 0 ? ` · ${prog?.mistakes} erro(s)` : ''}`
              }
              onPick={pick}
            />
          );
        })}
      </div>
      <ErrorText error={error} />
      <p className="text-center text-[11px] text-cream-300/60">
        {me.name} · cada anel gira em ritmo próprio e aleatório a cada partida
      </p>
    </div>
  );
}
