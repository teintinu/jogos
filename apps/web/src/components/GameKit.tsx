import type { PlayerPublic, Room } from '@jogos/shared';
import { type ComponentType, type ReactNode, useCallback, useState } from 'react';
import type { GameModuleProps } from '../games/types';
import { GameLayout } from './GameLayout';

/** Monta o módulo padrão (GameLayout + HelpRules + GameBoard) de um jogo. */
export function makeModule(title: string, Board: ComponentType<GameModuleProps>, Help: ComponentType) {
  function Module(props: GameModuleProps) {
    return (
      <GameLayout title={title} help={<Help />}>
        <Board {...props} />
      </GameLayout>
    );
  }
  Module.displayName = `${title}Module`;
  return Module;
}

/** Envio de ação para o engine do servidor com estado de carregamento e erro. */
export function useAction(sendAction: (a: unknown) => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const act = useCallback(
    async (action: unknown) => {
      setBusy(true);
      setError(null);
      try {
        await sendAction(action);
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [sendAction],
  );
  return { act, busy, error, setError };
}

export function ErrorText({ error }: { error: string | null }) {
  return error ? <p className="text-center text-sm text-clay-400">{error}</p> : null;
}

export function nameOf(room: Room, id: string | null | undefined): string {
  return room.players.find((p) => p.id === id)?.name ?? '?';
}

/** Faixa de jogadores com destaque de quem está na vez e informação extra (placar, cartas...). */
export function PlayerStrip(props: {
  room: Room;
  me: PlayerPublic;
  active?: string[];
  extra?: (playerId: string) => ReactNode;
  team?: (playerId: string) => number | undefined;
}) {
  const active = props.active ?? props.room.activePlayerIds ?? [];
  return (
    <ul className="flex w-full flex-wrap justify-center gap-1">
      {props.room.players.map((p) => {
        const t = props.team?.(p.id);
        return (
          <li
            key={p.id}
            className={`flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-xs ${
              active.includes(p.id) ? 'border-brass-500 bg-brass-500/10' : 'border-felt-700 bg-felt-900'
            }`}
          >
            {t !== undefined && (
              <span
                className={`size-2.5 rounded-full ${t === 0 ? 'bg-sky-400' : 'bg-rose-400'}`}
                title={`Dupla ${t + 1}`}
              />
            )}
            <span className={p.id === props.me.id ? 'font-semibold text-cream-50' : 'text-cream-200'}>
              {p.name}
              {p.id === props.me.id && ' (você)'}
            </span>
            {props.extra && <span className="text-cream-300">{props.extra(p.id)}</span>}
          </li>
        );
      })}
    </ul>
  );
}

export function WaitingView({ text }: { text?: string }) {
  return <p className="text-center text-cream-300">{text ?? 'Aguardando o servidor…'}</p>;
}

export function LogList({ log, room }: { log: string[]; room: Room }) {
  const fmt = (l: string) =>
    room.players.reduce((acc, p) => acc.replaceAll(p.id, p.name), l);
  return (
    <ol className="max-h-40 w-full space-y-0.5 overflow-y-auto text-xs text-cream-300/70">
      {log
        .slice()
        .reverse()
        .map((l, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: log append-only
          <li key={i}>{fmt(l)}</li>
        ))}
    </ol>
  );
}

/** Tabuleiro quadrado genérico. */
export function SquareGrid(props: {
  rows: number;
  cols: number;
  cell: (r: number, c: number) => ReactNode;
  onCell?: (r: number, c: number) => void;
  cellClass?: (r: number, c: number) => string;
  disabled?: (r: number, c: number) => boolean;
  maxWidth?: string;
  label?: (r: number, c: number) => string;
}) {
  const cells: ReactNode[] = [];
  for (let r = 0; r < props.rows; r++) {
    for (let c = 0; c < props.cols; c++) {
      const content = props.cell(r, c);
      const cls = `flex aspect-square items-center justify-center ${props.cellClass?.(r, c) ?? ''}`;
      cells.push(
        props.onCell ? (
          <button
            key={`${r}-${c}`}
            type="button"
            className={cls}
            disabled={props.disabled?.(r, c)}
            onClick={() => props.onCell?.(r, c)}
            aria-label={props.label?.(r, c) ?? `Linha ${r + 1}, coluna ${c + 1}`}
          >
            {content}
          </button>
        ) : (
          <div key={`${r}-${c}`} className={cls}>
            {content}
          </div>
        ),
      );
    }
  }
  return (
    <div
      className="grid w-full gap-px rounded-xl bg-felt-950 p-1 shadow-inner"
      style={{
        gridTemplateColumns: `repeat(${props.cols}, minmax(0, 1fr))`,
        maxWidth: props.maxWidth ?? '32rem',
      }}
    >
      {cells}
    </div>
  );
}

/** Ficha redonda colorida. */
export function Stone({ color, ring }: { color: string; ring?: boolean }) {
  return (
    <span
      className={`block size-[78%] rounded-full shadow-md ${ring ? 'ring-2 ring-brass-400' : ''}`}
      style={{ background: color }}
    />
  );
}

/** Selecionar e confirmar (comum em jogos de cartas que pedem várias cartas). */
export function toggle(list: number[], i: number): number[] {
  return list.includes(i) ? list.filter((x) => x !== i) : [...list, i];
}
