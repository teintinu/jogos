import {
  type BlocksAction,
  type BlocksProgress,
  type BlocksView,
  blocksCells,
} from '@jogos/shared';
import { ErrorText, useAction, WaitingView } from '../../../components/GameKit';
import type { GameModuleProps } from '../../types';
import { blocksStatus, blocksVisibleCells, PIECE_COLOR } from '../logic/state';

function BlocksBoard(props: {
  view: BlocksView;
  progress: BlocksProgress | undefined;
  interactive: boolean;
  busy: boolean;
  onAct: (a: BlocksAction) => void;
}) {
  const { view, progress, interactive, busy, onAct } = props;
  const { cols, rows } = view.puzzle;
  const piece = progress?.piece;
  const pieceCells = piece ? blocksCells(piece.kind, piece.rot, piece.x, piece.y) : [];
  const filled = blocksVisibleCells(cols, progress?.board ?? [], pieceCells);
  const pieceSet = new Set(pieceCells.map(([x, y]) => y * cols + x));
  const cells = [];
  for (let i = 0; i < cols * rows; i++) {
    const isPiece = pieceSet.has(i);
    const cls = isPiece
      ? PIECE_COLOR[piece?.kind ?? 'I']
      : filled.has(i)
        ? 'bg-cream-300/80'
        : 'bg-felt-800/60';
    cells.push(<div key={i} className={`aspect-square rounded-[2px] ${cls}`} />);
  }
  return (
    <div className="flex flex-col items-center gap-2">
      <fieldset
        className="m-0 grid w-full max-w-[15rem] gap-px rounded-lg border-0 bg-felt-950 p-1 shadow-inner"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        aria-label="Tabuleiro de blocos"
      >
        {cells}
      </fieldset>
      {interactive && piece && (
        <div className="flex flex-wrap justify-center gap-1">
          <button
            type="button"
            className="rounded-lg bg-felt-800 px-2 py-1 text-sm text-cream-100 enabled:hover:bg-felt-700 disabled:opacity-40"
            disabled={busy}
            onClick={() => onAct({ type: 'rotate' })}
            aria-label="Girar peça"
          >
            ↻ Girar
          </button>
          <button
            type="button"
            className="rounded-lg bg-felt-800 px-2 py-1 text-sm text-cream-100 enabled:hover:bg-felt-700 disabled:opacity-40"
            disabled={busy}
            onClick={() => onAct({ type: 'move', dx: -1 })}
            aria-label="Mover para a esquerda"
          >
            ◀
          </button>
          <button
            type="button"
            className="rounded-lg bg-felt-800 px-2 py-1 text-sm text-cream-100 enabled:hover:bg-felt-700 disabled:opacity-40"
            disabled={busy}
            onClick={() => onAct({ type: 'move', dx: 1 })}
            aria-label="Mover para a direita"
          >
            ▶
          </button>
          <button
            type="button"
            className="rounded-lg bg-brass-500 px-2 py-1 text-sm font-semibold text-felt-950 enabled:hover:bg-brass-400 disabled:opacity-40"
            disabled={busy}
            onClick={() => onAct({ type: 'drop' })}
          >
            ⬇ Soltar
          </button>
        </div>
      )}
    </div>
  );
}

export function GameBoard({ room, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as BlocksView | null;
  const { act, busy, error } = useAction(sendAction);
  if (!v) return <WaitingView />;
  const order = [v.me, ...v.players.filter((p) => p !== v.me)];
  const solo = order.length === 1;
  const myProgress = v.progress[v.me];

  const onAct = (a: BlocksAction) => {
    if (room.status !== 'active' || v.winnerId || v.ended || myProgress?.finished) return;
    void act(a);
  };

  return (
    <div className="w-full space-y-2">
      {!solo && (
        <p className="text-center text-xs text-cream-300">
          A mesma fila de peças para os dois. Complete as linhas primeiro para vencer!
        </p>
      )}
      <div className={solo ? 'mx-auto w-full max-w-[18rem]' : 'grid gap-2 md:grid-cols-2'}>
        {order.map((playerId) => {
          const p = room.players.find((x) => x.id === playerId);
          const prog = v.progress[playerId];
          const isMe = playerId === v.me;
          const alive = room.status === 'active' && !v.winnerId && !v.ended && !prog?.finished;
          return (
            <section
              key={playerId}
              className={`flex min-w-0 flex-col gap-2 rounded-2xl border p-2 ${
                isMe ? 'border-brass-500/70 bg-felt-900' : 'border-felt-700 bg-felt-900/70'
              }`}
              aria-label={`Torre de ${p?.name ?? '?'}`}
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
                  {blocksStatus(prog, v.puzzle.targetLines)}
                </span>
              </header>
              <BlocksBoard
                view={v}
                progress={prog}
                interactive={isMe && alive}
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
