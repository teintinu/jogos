import {
  ARROW_DELTA,
  type ArrowDirection,
  type ArrowProgress,
  type ArrowView,
  arrowCanExit,
} from '@jogos/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ErrorText, useAction, WaitingView } from '../../../components/GameKit';
import type { GameModuleProps } from '../../types';
import { arrowByCell, arrowTravel } from '../logic/state';

const GLYPH: Record<ArrowDirection, string> = { up: '▲', down: '▼', left: '◀', right: '▶' };
const TILE: Record<ArrowDirection, string> = {
  up: 'bg-sky-500 text-sky-950',
  down: 'bg-rose-500 text-rose-950',
  left: 'bg-amber-400 text-amber-950',
  right: 'bg-emerald-400 text-emerald-950',
};

/** Animação do toque: deslocamento em casas + duração (ms). */
interface ArrowAnim {
  arrowId: number;
  dx: number;
  dy: number;
  duration: number;
}

function ArrowBoard(props: {
  view: ArrowView;
  progress: ArrowProgress | undefined;
  interactive: boolean;
  busy: boolean;
  anim: ArrowAnim | null;
  onTap: (arrowId: number) => void;
}) {
  const { view, progress, interactive, busy, anim, onTap } = props;
  const removed = progress?.removed ?? [];
  const byCell = useMemo(() => arrowByCell(view.puzzle, removed), [view.puzzle, removed]);
  const size = view.puzzle.size;
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [cellStep, setCellStep] = useState(0);

  // Mede a casa (largura + gap) para animar em pixels exatos, responsivo inclusive.
  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const measure = () => {
      const first = el.firstElementChild as HTMLElement | null;
      const gap = Number.parseFloat(getComputedStyle(el).columnGap) || 0;
      setCellStep((first?.getBoundingClientRect().width ?? 0) + gap);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const cells = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const arrow = byCell.get(r * size + c);
      const moving = !!arrow && anim?.arrowId === arrow.id;
      const cls = `grid aspect-square place-items-center rounded-md text-[clamp(14px,5.2vw,24px)] ${
        arrow ? `${TILE[arrow.dir]} shadow` : 'bg-felt-800/60'
      } ${moving ? 'relative z-10' : ''}`;
      const style =
        moving && anim && cellStep > 0
          ? {
              transform: `translate(${anim.dx * cellStep}px, ${anim.dy * cellStep}px)`,
              transition: `transform ${anim.duration}ms cubic-bezier(0.4, 0, 0.2, 1)`,
            }
          : undefined;
      cells.push(
        arrow && interactive ? (
          <button
            key={`${r}-${c}`}
            type="button"
            className={`${cls} transition enabled:hover:scale-105 enabled:hover:brightness-110`}
            disabled={busy}
            style={style}
            aria-label={`Seta ${GLYPH[arrow.dir]} em linha ${r + 1}, coluna ${c + 1}`}
            onClick={() => onTap(arrow.id)}
          >
            {GLYPH[arrow.dir]}
          </button>
        ) : (
          <div key={`${r}-${c}`} className={cls} style={style} aria-hidden={!arrow}>
            {arrow ? GLYPH[arrow.dir] : ''}
          </div>
        ),
      );
    }
  }
  return (
    <div
      ref={gridRef}
      className="grid w-full gap-1 overflow-hidden rounded-xl bg-felt-950 p-1.5 shadow-inner"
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
  anim: ArrowAnim | null;
  onTap: (arrowId: number) => void;
}) {
  const { view, playerId, name, isMe, interactive, busy, winner, status, anim, onTap } = props;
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
        anim={isMe ? anim : null}
        onTap={onTap}
      />
    </section>
  );
}

export function GameBoard({ room, me, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as ArrowView | null;
  const { act, busy, error } = useAction(sendAction);
  const [anim, setAnim] = useState<ArrowAnim | null>(null);
  const locked = useRef(false);
  const timers = useRef<number[]>([]);

  useEffect(
    () => () => {
      for (const timer of timers.current) window.clearTimeout(timer);
    },
    [],
  );

  if (!v) return <WaitingView />;

  const order = [v.me, ...v.players.filter((p) => p !== v.me)];
  const total = v.puzzle.arrows.length;
  const solo = order.length === 1;
  const myProgress = v.progress[v.me];

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const tap = (arrowId: number) => {
    if (locked.current) return;
    if (room.status !== 'active' || v.winnerId || myProgress?.finished) return;
    const arrow = v.puzzle.arrows.find((a) => a.id === arrowId);
    if (!arrow) return;
    const removed = myProgress?.removed ?? [];
    const delta = ARROW_DELTA[arrow.dir];
    locked.current = true;

    if (arrowCanExit(v.puzzle, arrowId, removed)) {
      // Seta livre: sai voando e só então avisa o servidor (a animação não é cortada).
      const travel = arrowTravel(v.puzzle, arrow, removed);
      const duration = Math.min(650, Math.max(180, Math.round(travel.cells * 80) + 100));
      setAnim({
        arrowId,
        dx: delta.dc * travel.cells,
        dy: delta.dr * travel.cells,
        duration,
      });
      later(() => {
        void (async () => {
          const ok = await act({ type: 'tap', arrow: arrowId });
          if (!ok) {
            // Servidor recusou (ex.: perdeu a corrida): a seta volta para o lugar.
            setAnim({ arrowId, dx: 0, dy: 0, duration });
            later(() => {
              setAnim(null);
              locked.current = false;
            }, duration + 20);
            return;
          }
          // A visão atualizada remove a seta; limpa a animação depois de ela sumir.
          later(() => {
            setAnim(null);
            locked.current = false;
          }, 350);
        })();
      }, duration + 20);
      return;
    }

    // Seta bloqueada: desliza até a seta da frente e volta. O servidor confirma e avisa.
    const travel = arrowTravel(v.puzzle, arrow, removed);
    const cells = Math.max(0.18, travel.cells);
    const slide = Math.min(420, Math.max(130, Math.round(cells * 80) + 90));
    setAnim({ arrowId, dx: delta.dc * cells, dy: delta.dr * cells, duration: slide });
    void act({ type: 'tap', arrow: arrowId });
    later(() => {
      setAnim({ arrowId, dx: 0, dy: 0, duration: slide + 50 });
      later(() => {
        setAnim(null);
        locked.current = false;
      }, slide + 70);
    }, slide + 40);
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
              anim={anim}
              onTap={tap}
            />
          );
        })}
      </div>
      <ErrorText error={error} />
      <p className="text-center text-[11px] text-cream-300/60">
        {me.name} · toque numa seta: ela desliza até a borda ou bate na que estiver no caminho
      </p>
    </div>
  );
}
