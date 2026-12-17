import type { DifferencesProgress, DifferencesView } from '@jogos/shared';
import { useEffect, useRef } from 'react';
import { ErrorText, useAction, WaitingView } from '../../../components/GameKit';
import { warnMove } from '../../../lib/toast';
import type { GameModuleProps } from '../../types';
import { diffFoundSet, diffStatus } from '../logic/state';

function DiffGrid(props: {
  image: string[];
  size: number;
  found: Set<number>;
  interactive: boolean;
  busy: boolean;
  onFind: (cell: number) => void;
  label: string;
}) {
  const { image, size, found, interactive, busy, onFind, label } = props;
  const cells = image.map((symbol, index) => ({ id: `${label}-${index}`, symbol, cell: index }));
  return (
    <fieldset
      className="m-0 grid w-full gap-0.5 rounded-lg border-0 bg-felt-950 p-1"
      style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
      aria-label={label}
    >
      {cells.map(({ id, symbol, cell }) => {
        const marked = found.has(cell);
        const cls = `grid aspect-square place-items-center rounded text-[clamp(10px,3.4vw,18px)] leading-none ${
          marked ? 'bg-emerald-500/30 ring-1 ring-emerald-400' : 'bg-felt-800/70'
        }`;
        return interactive ? (
          <button
            key={id}
            type="button"
            disabled={busy}
            aria-label={`${label}, casa ${cell + 1}${marked ? ' (marcada)' : ''}`}
            className={cls}
            onClick={() => onFind(cell)}
          >
            {symbol}
          </button>
        ) : (
          <div key={id} className={cls} aria-hidden>
            {symbol}
          </div>
        );
      })}
    </fieldset>
  );
}

function Panel(props: {
  view: DifferencesView;
  playerId: string;
  name: string;
  isMe: boolean;
  interactive: boolean;
  busy: boolean;
  winner: boolean;
  status: string;
  onFind: (cell: number) => void;
}) {
  const { view, playerId, name, isMe, interactive, busy, winner, status, onFind } = props;
  const progress: DifferencesProgress | undefined = view.progress[playerId];
  const found = diffFoundSet(progress?.found ?? []);
  return (
    <section
      className={`flex min-w-0 flex-col gap-1.5 rounded-2xl border p-2 ${
        isMe ? 'border-brass-500/70 bg-felt-900' : 'border-felt-700 bg-felt-900/70'
      }`}
      aria-label={`Imagens de ${name}`}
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
      <div className="grid grid-cols-2 gap-1.5">
        <DiffGrid
          image={view.puzzle.left}
          size={view.puzzle.size}
          found={found}
          interactive={interactive}
          busy={busy}
          onFind={onFind}
          label="Imagem da esquerda"
        />
        <DiffGrid
          image={view.puzzle.right}
          size={view.puzzle.size}
          found={found}
          interactive={interactive}
          busy={busy}
          onFind={onFind}
          label="Imagem da direita"
        />
      </div>
    </section>
  );
}

export function GameBoard({ room, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as DifferencesView | null;
  const { act, busy, error } = useAction(sendAction);
  const mistakes = v?.progress[v.me]?.mistakes ?? 0;
  const previousMistakes = useRef(mistakes);

  useEffect(() => {
    if (mistakes > previousMistakes.current) {
      warnMove('Essa casa é igual nas duas imagens — procure outra diferença');
    }
    previousMistakes.current = mistakes;
  }, [mistakes]);

  if (!v) return <WaitingView />;
  const order = [v.me, ...v.players.filter((p) => p !== v.me)];
  const solo = order.length === 1;
  const myProgress = v.progress[v.me];
  const total = v.puzzle.diffs.length;

  const find = (cell: number) => {
    if (room.status !== 'active' || v.winnerId || myProgress?.finished) return;
    void act({ type: 'find', cell });
  };

  return (
    <div className="w-full space-y-2">
      {!solo && (
        <p className="text-center text-xs text-cream-300">
          As mesmas duas imagens para os dois. Quem achar todas as diferenças primeiro vence!
        </p>
      )}
      <div className={solo ? 'mx-auto w-full max-w-[26rem]' : 'grid gap-2 md:grid-cols-2'}>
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
              status={diffStatus(prog?.found.length ?? 0, total, prog?.mistakes ?? 0)}
              onFind={find}
            />
          );
        })}
      </div>
      <ErrorText error={error} />
    </div>
  );
}
