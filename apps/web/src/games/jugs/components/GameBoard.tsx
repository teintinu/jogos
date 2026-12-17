import type { JugsAction, JugsProgress, JugsView } from '@jogos/shared';
import { ErrorText, useAction, WaitingView } from '../../../components/GameKit';
import type { GameModuleProps } from '../../types';
import { jugFillPercent, jugStatus } from '../logic/state';

function Jug(props: {
  label: string;
  amount: number;
  capacity: number;
  interactive: boolean;
  busy: boolean;
  target: boolean;
  act: (a: JugsAction) => void;
}) {
  const { label, amount, capacity, interactive, busy, target, act } = props;
  const pct = jugFillPercent(amount, capacity);
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
      <div className="relative h-40 w-20 overflow-hidden rounded-b-2xl rounded-t-lg border-2 border-felt-600 bg-felt-950">
        <div
          className={`absolute inset-x-0 bottom-0 transition-all duration-300 ${target ? 'bg-emerald-400' : 'bg-sky-400'}`}
          style={{ height: `${pct}%` }}
        />
        <span className="absolute inset-0 grid place-items-center text-lg font-bold text-cream-50 drop-shadow">
          {amount}
        </span>
      </div>
      <span className="text-xs text-cream-300">
        {label} (capacidade {capacity})
      </span>
      <div className="flex flex-wrap justify-center gap-1">
        <button
          type="button"
          className="rounded-lg bg-felt-800 px-2 py-1 text-xs text-cream-100 enabled:hover:bg-felt-700 disabled:opacity-40"
          disabled={!interactive || busy}
          onClick={() => act({ type: 'fill', jug: label === 'A' ? 0 : 1 })}
        >
          Encher
        </button>
        <button
          type="button"
          className="rounded-lg bg-felt-800 px-2 py-1 text-xs text-cream-100 enabled:hover:bg-felt-700 disabled:opacity-40"
          disabled={!interactive || busy}
          onClick={() => act({ type: 'empty', jug: label === 'A' ? 0 : 1 })}
        >
          Esvaziar
        </button>
        <button
          type="button"
          className="rounded-lg bg-felt-800 px-2 py-1 text-xs text-cream-100 enabled:hover:bg-felt-700 disabled:opacity-40"
          disabled={!interactive || busy}
          onClick={() => act({ type: 'pour', jug: label === 'A' ? 0 : 1 })}
        >
          Transferir
        </button>
      </div>
    </div>
  );
}

function JugsBoard(props: {
  view: JugsView;
  progress: JugsProgress | undefined;
  interactive: boolean;
  busy: boolean;
  onAct: (a: JugsAction) => void;
}) {
  const { view, progress, interactive, busy, onAct } = props;
  const amounts = progress?.amounts ?? [0, 0];
  const target = view.puzzle.target;
  return (
    <div className="flex w-full items-end justify-center gap-3">
      {([0, 1] as const).map((i) => (
        <Jug
          key={i}
          label={i === 0 ? 'A' : 'B'}
          amount={amounts[i] ?? 0}
          capacity={view.puzzle.caps[i] ?? 0}
          target={amounts[i] === target}
          interactive={interactive}
          busy={busy}
          act={onAct}
        />
      ))}
    </div>
  );
}

export function GameBoard({ room, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as JugsView | null;
  const { act, busy, error } = useAction(sendAction);
  if (!v) return <WaitingView />;
  const order = [v.me, ...v.players.filter((p) => p !== v.me)];
  const solo = order.length === 1;
  const myProgress = v.progress[v.me];

  const onAct = (a: JugsAction) => {
    if (room.status !== 'active' || v.winnerId || myProgress?.finished) return;
    void act(a);
  };

  return (
    <div className="w-full space-y-2">
      <p className="text-center text-sm text-cream-200">
        Encha, esvazie ou transfira até uma jarra ter{' '}
        <strong className="text-brass-400">{v.puzzle.target}</strong> unidades. Mínimo:{' '}
        {v.puzzle.minMoves} movimentos.
      </p>
      {!solo && (
        <p className="text-center text-xs text-cream-300">
          Mesmas jarras e mesmo alvo para os dois. Quem atingir primeiro vence!
        </p>
      )}
      <div className={solo ? 'mx-auto w-full max-w-[24rem]' : 'grid gap-2 md:grid-cols-2'}>
        {order.map((playerId) => {
          const p = room.players.find((x) => x.id === playerId);
          const prog = v.progress[playerId];
          const isMe = playerId === v.me;
          const amounts = prog?.amounts ?? [0, 0];
          return (
            <section
              key={playerId}
              className={`flex min-w-0 flex-col gap-2 rounded-2xl border p-2 ${
                isMe ? 'border-brass-500/70 bg-felt-900' : 'border-felt-700 bg-felt-900/70'
              }`}
              aria-label={`Jarras de ${p?.name ?? '?'}`}
            >
              <header className="flex items-baseline justify-between gap-2 px-0.5">
                <span
                  className={`truncate text-sm font-semibold ${isMe ? 'text-cream-50' : 'text-cream-200'}`}
                >
                  {p?.name ?? '?'}
                  {isMe && <span className="font-normal text-cream-300"> (você)</span>}
                  {v.winnerId === playerId && (
                    <span className="ml-1" role="img" aria-label="venceu">
                      🏆
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-xs text-cream-300">
                  {jugStatus(v.puzzle.target, amounts, prog?.moves ?? 0, prog?.finished ?? false)}
                </span>
              </header>
              <JugsBoard
                view={v}
                progress={prog}
                interactive={isMe && room.status === 'active' && !v.winnerId && !prog?.finished}
                busy={busy}
                onAct={onAct}
              />
            </section>
          );
        })}
      </div>
      <ErrorText error={error} />
    </div>
  );
}
