import type { ArrowDirection, ArrowProgress, ArrowView } from '@jogos/shared';
import { useMemo } from 'react';
import { ErrorText, useAction, WaitingView } from '../../../components/GameKit';
import type { GameModuleProps } from '../../types';
import { arrowByCell } from '../logic/state';

const GLYPH: Record<ArrowDirection, string> = { up: '▲', down: '▼', left: '◀', right: '▶' };
const TILE: Record<ArrowDirection, string> = {
  up: 'bg-sky-500 text-sky-950',
  down: 'bg-rose-500 text-rose-950',
  left: 'bg-amber-400 text-amber-950',
  right: 'bg-emerald-400 text-emerald-950',
};

function ArrowBoard(props: {
  view: ArrowView;
  progress: ArrowProgress | undefined;
  interactive: boolean;
  busy: boolean;
  onTap: (arrowId: number) => void;
}) {
  const { view, progress, interactive, busy, onTap } = props;
  const removed = progress?.removed ?? [];
  const byCell = useMemo(() => arrowByCell(view.puzzle, removed), [view.puzzle, removed]);
  const size = view.puzzle.size;
  const cells = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const arrow = byCell.get(r * size + c);
      const cls = `grid aspect-square place-items-center rounded-md text-[clamp(14px,5.2vw,24px)] ${
        arrow ? `${TILE[arrow.dir]} shadow` : 'bg-felt-800/60'
      }`;
      cells.push(
        arrow && interactive ? (
          <button
            key={`${r}-${c}`}
            type="button"
            className={`${cls} transition enabled:hover:scale-105 enabled:hover:brightness-110`}
            disabled={busy}
            aria-label={`Seta ${GLYPH[arrow.dir]} em linha ${r + 1}, coluna ${c + 1}`}
            onClick={() => onTap(arrow.id)}
          >
            {GLYPH[arrow.dir]}
          </button>
        ) : (
          <div key={`${r}-${c}`} className={cls} aria-hidden={!arrow}>
            {arrow ? GLYPH[arrow.dir] : ''}
          </div>
        ),
      );
    }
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
  view: ArrowView;
  playerId: string;
  name: string;
  isMe: boolean;
  interactive: boolean;
  busy: boolean;
  winner: boolean;
  status: string;
  onTap: (arrowId: number) => void;
}) {
  const { view, playerId, name, isMe, interactive, busy, winner, status, onTap } = props;
  const progress = view.progress[playerId];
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
      <ArrowBoard
        view={view}
        progress={progress}
        interactive={interactive}
        busy={busy}
        onTap={onTap}
      />
    </section>
  );
}

export function GameBoard({ room, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as ArrowView | null;
  const { act, busy, error } = useAction(sendAction);

  if (!v) return <WaitingView />;

  const order = [v.me, ...v.players.filter((p) => p !== v.me)];
  const total = v.puzzle.arrows.length;
  const solo = order.length === 1;
  const myProgress = v.progress[v.me];

  const tap = (arrowId: number) => {
    if (room.status !== 'active' || v.winnerId || myProgress?.finished) return;
    void act({ type: 'tap', arrow: arrowId });
  };

  return (
    <div className="w-full space-y-2">
      {!solo && (
        <p className="text-center text-xs text-cream-300">
          Mesmo tabuleiro para os dois. Cada um resolve o seu — quem terminar primeiro vence!
        </p>
      )}
      <div className={solo ? 'mx-auto w-full max-w-[22rem]' : 'grid gap-2 md:grid-cols-2'}>
        {order.map((playerId) => {
          const p = room.players.find((x) => x.id === playerId);
          const prog = v.progress[playerId];
          const done = prog?.removed.length ?? 0;
          const finished = prog?.finished ?? false;
          const isMe = playerId === v.me;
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
              status={finished ? 'terminou!' : `${done}/${total} setas`}
              onTap={tap}
            />
          );
        })}
      </div>
      <ErrorText error={error} />
    </div>
  );
}
