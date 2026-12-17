import type { MirrorView } from '@jogos/shared';
import { useState } from 'react';
import { ErrorText, useAction, WaitingView } from '../../../components/GameKit';
import type { GameModuleProps } from '../../types';
import { mirrorRoleLabel } from '../logic/state';

function MirrorGrid(props: {
  colors: readonly string[];
  size: number;
  interactive: boolean;
  busy: boolean;
  selected: number | null;
  ping: number | null;
  onCell: (cell: number) => void;
  label: string;
}) {
  const { colors, size, interactive, busy, selected, ping, onCell, label } = props;
  const cells = colors.map((color, index) => ({ id: `${label}-${index}`, color, cell: index }));
  return (
    <fieldset
      className="m-0 grid w-full gap-1 rounded-xl border-0 bg-felt-950 p-1.5 shadow-inner"
      style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
      aria-label={label}
    >
      {cells.map(({ id, color, cell }) => {
        const isSelected = selected === cell;
        const isPing = ping === cell;
        const cls = `aspect-square rounded-lg border-2 transition ${
          isSelected
            ? 'border-cream-50 scale-95'
            : isPing
              ? 'border-amber-300 animate-pulse'
              : 'border-transparent'
        }`;
        const style = { backgroundColor: color };
        return interactive ? (
          <button
            key={id}
            type="button"
            disabled={busy}
            className={cls}
            style={style}
            aria-label={`${label}, casa ${cell + 1}`}
            onClick={() => onCell(cell)}
          />
        ) : (
          <div key={id} className={cls} style={style} aria-hidden />
        );
      })}
    </fieldset>
  );
}

export function GameBoard({ room, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as MirrorView | null;
  const { act, busy, error } = useAction(sendAction);
  const [selected, setSelected] = useState<number | null>(null);
  if (!v) return <WaitingView />;

  const isSolo = v.players.length === 1;
  const isGuide = v.me === v.guide;
  const isBuilder = v.me === v.builder;
  const canSwap = isBuilder && room.status === 'active' && !v.solved;
  const canPing = !isSolo && isGuide && room.status === 'active' && !v.solved;

  const onCurrentCell = (cell: number) => {
    if (!room.status || v.solved) return;
    if (canPing) {
      void act({ type: 'ping', cell });
      return;
    }
    if (!canSwap) return;
    if (selected === null) {
      setSelected(cell);
      return;
    }
    if (selected === cell) {
      setSelected(null);
      return;
    }
    void act({ type: 'swap', a: selected, b: cell });
    setSelected(null);
  };

  return (
    <div className="w-full space-y-2">
      <p className="text-center text-xs text-cream-300">{mirrorRoleLabel(v)}</p>
      {v.solved && (
        <p className="text-center text-base font-semibold text-brass-400">
          🎉 Espelho reconstruído!
        </p>
      )}
      <div className="grid gap-2 md:grid-cols-2">
        {v.target && (
          <section className="flex min-w-0 flex-col gap-1.5 rounded-2xl border border-felt-700 bg-felt-900/70 p-2">
            <header className="flex items-baseline justify-between gap-2 px-0.5">
              <span className="truncate text-sm font-semibold text-cream-200">
                {isGuide && !isSolo ? 'Padrão original' : 'Padrão a copiar'}
              </span>
              <span className="text-xs text-cream-300">
                {v.size}×{v.size}
              </span>
            </header>
            <MirrorGrid
              colors={v.target}
              size={v.size}
              interactive={false}
              busy={busy}
              selected={null}
              ping={null}
              onCell={() => {}}
              label="Padrão original"
            />
          </section>
        )}
        <section
          className={`flex min-w-0 flex-col gap-1.5 rounded-2xl border p-2 ${
            isBuilder ? 'border-brass-500/70 bg-felt-900' : 'border-felt-700 bg-felt-900/70'
          }`}
        >
          <header className="flex items-baseline justify-between gap-2 px-0.5">
            <span className="truncate text-sm font-semibold text-cream-100">
              {isSolo ? 'Seu tabuleiro' : isGuide ? 'Tabuleiro do montador' : 'Seu tabuleiro'}
            </span>
            <span className="text-xs text-cream-300">
              {canPing ? 'clique para destacar' : canSwap ? 'clique em duas peças para trocar' : ''}
            </span>
          </header>
          <MirrorGrid
            colors={v.current}
            size={v.size}
            interactive={canSwap || canPing}
            busy={busy}
            selected={selected}
            ping={v.ping}
            onCell={onCurrentCell}
            label="Tabuleiro atual"
          />
        </section>
      </div>
      <ErrorText error={error} />
    </div>
  );
}
