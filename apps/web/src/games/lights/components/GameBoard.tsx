import type { LightsProgress, LightsView } from '@jogos/shared';
import { ErrorText, useAction, WaitingView } from '../../../components/GameKit';
import type { GameModuleProps } from '../../types';
import { lightsStatus } from '../logic/state';

function LightsBoard(props: {
  view: LightsView;
  progress: LightsProgress | undefined;
  interactive: boolean;
  busy: boolean;
  onToggle: (cell: number) => void;
}) {
  const { view, progress, interactive, busy, onToggle } = props;
  const size = view.puzzle.size;
  const board = progress?.board ?? view.puzzle.initial;
  const cells = [];
  for (let i = 0; i < size * size; i++) {
    const lit = board[i] === '1';
    const cls = `aspect-square rounded-md transition ${
      lit ? 'bg-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.55)]' : 'bg-felt-800'
    } ${interactive && !lit ? 'enabled:hover:bg-felt-700' : ''}`;
    cells.push(
      interactive ? (
        <button
          key={i}
          type="button"
          disabled={busy}
          aria-label={`Casa ${i + 1} ${lit ? 'acesa' : 'apagada'}`}
          className={cls}
          onClick={() => onToggle(i)}
        />
      ) : (
        <div key={i} className={cls} aria-hidden />
      ),
    );
  }
  return (
    <div
      className="grid w-full gap-1 rounded-xl bg-felt-950 p-1.5 shadow-inner"
      style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
    >
      {cells}
    </div>
  );
}

function Panel(props: {
  view: LightsView;
  playerId: string;
  name: string;
  isMe: boolean;
  interactive: boolean;
  busy: boolean;
  winner: boolean;
  status: string;
  onToggle: (cell: number) => void;
}) {
  const { view, playerId, name, isMe, interactive, busy, winner, status, onToggle } = props;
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
      <LightsBoard
        view={view}
        progress={view.progress[playerId]}
        interactive={interactive}
        busy={busy}
        onToggle={onToggle}
      />
    </section>
  );
}

export function GameBoard({ room, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as LightsView | null;
  const { act, busy, error } = useAction(sendAction);
  if (!v) return <WaitingView />;
  const order = [v.me, ...v.players.filter((p) => p !== v.me)];
  const solo = order.length === 1;
  const myProgress = v.progress[v.me];

  const toggle = (cell: number) => {
    if (room.status !== 'active' || v.winnerId || myProgress?.finished) return;
    void act({ type: 'toggle', cell });
  };

  return (
    <div className="w-full space-y-2">
      {!solo && (
        <p className="text-center text-xs text-cream-300">
          Mesmo tabuleiro inicial para os dois. Acenda tudo primeiro para vencer!
        </p>
      )}
      <div className={solo ? 'mx-auto w-full max-w-[22rem]' : 'grid gap-2 md:grid-cols-2'}>
        {order.map((playerId) => {
          const p = room.players.find((x) => x.id === playerId);
          const prog = v.progress[playerId];
          const isMe = playerId === v.me;
          return (
            <Panel
              key={playerId}
              view={v}
              playerId={playerId}
              name={p?.name ?? '?'}
              isMe={isMe}
              interactive={isMe && room.status === 'active' && !v.winnerId && !prog?.finished}
              busy={busy}
              winner={v.winnerId === playerId}
              status={lightsStatus(prog)}
              onToggle={toggle}
            />
          );
        })}
      </div>
      <ErrorText error={error} />
    </div>
  );
}
