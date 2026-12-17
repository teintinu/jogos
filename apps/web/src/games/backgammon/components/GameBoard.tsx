import type { BackgammonView } from '@jogos/shared';
import { useEffect, useState } from 'react';
import { ErrorText, LogList, nameOf, useAction, WaitingView } from '../../../components/GameKit';
import type { GameModuleProps } from '../../types';
import { BOTTOM, DIE_FACE, TOP } from '../logic/state';

const COLORS = ['#f8fafc', '#b91c1c'];

export function GameBoard({ room, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as BackgammonView | null;
  const { act, busy, error } = useAction(sendAction);
  const [from, setFrom] = useState<number | 'bar' | null>(null);
  useEffect(() => setFrom(null), [v?.remaining.join(), v?.turn]);
  if (!v) return <WaitingView />;

  const myTurn = v.turn === v.me;
  const sources = new Set(v.legal.map((l) => l.from));
  const targets = new Map(v.legal.filter((l) => l.from === from).map((l) => [l.to, l.die]));
  const mustBar = v.legal.some((l) => l.from === 'bar');

  const clickPoint = (i: number) => {
    if (!myTurn) return;
    if (from !== null && targets.has(i)) {
      void act({ type: 'move', from, die: targets.get(i) });
      return;
    }
    setFrom(sources.has(i) ? i : null);
  };

  const renderPoint = (i: number, top: boolean) => {
    const n = v.points[i] ?? 0;
    const owner = n > 0 ? 0 : 1;
    const k = Math.abs(n);
    const isSrc = myTurn && sources.has(i);
    const isTgt = targets.has(i);
    return (
      <button
        key={i}
        type="button"
        onClick={() => clickPoint(i)}
        disabled={!myTurn || busy}
        aria-label={`Ponto ${i}: ${k} peça(s)`}
        className={`relative flex h-36 flex-1 ${top ? 'flex-col' : 'flex-col-reverse'} items-center gap-0.5 px-0.5 pt-1 sm:h-44`}
      >
        <span
          className="absolute inset-x-0 h-full"
          style={{
            clipPath: top ? 'polygon(0 0, 100% 0, 50% 100%)' : 'polygon(0 100%, 100% 100%, 50% 0)',
            background: isTgt ? '#c99a3a' : i % 2 ? '#7c2d12' : '#d6b98c',
            opacity: isTgt ? 0.9 : 0.8,
            top: 0,
          }}
        />
        {Array.from({ length: Math.min(k, 5) }, (_, j) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: peças idênticas
            key={j}
            className={`relative z-10 size-5 rounded-full border sm:size-6 ${from === i && j === 0 ? 'ring-2 ring-sky-400' : ''} ${isSrc && j === 0 ? 'ring-2 ring-brass-400' : ''}`}
            style={{ background: COLORS[owner], borderColor: owner ? '#450a0a' : '#475569' }}
          />
        ))}
        {k > 5 && <span className="relative z-10 text-xs font-bold text-cream-50">+{k - 5}</span>}
        <span className={`absolute ${top ? '-top-4' : '-bottom-4'} text-[10px] text-cream-300/60`}>{i}</span>
      </button>
    );
  };

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <p className="text-sm text-cream-300">
        Você: {v.seat === 0 ? 'brancas (24 → 1)' : 'vermelhas (1 → 24)'} · fora: {v.off[0]} × {v.off[1]}
      </p>
      <div className="flex items-center gap-3 text-3xl">
        {v.dice.map((d, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: dois dados
          <span key={i} className={v.remaining.includes(d) ? 'text-cream-50' : 'text-cream-300/40'}>
            {DIE_FACE[d]}
          </span>
        ))}
        <span className="text-sm text-cream-300">
          {v.turn ? (myTurn ? `restam: ${v.remaining.join(', ') || '—'}` : `vez de ${nameOf(room, v.turn)}`) : ''}
        </span>
      </div>
      <div className="w-full max-w-2xl rounded-2xl border-4 border-amber-950 bg-emerald-950 p-2 pt-5 pb-5">
        <div className="flex">{TOP.map((i) => renderPoint(i, true))}</div>
        <div className="my-2 flex items-center justify-center gap-2.5 text-xs text-cream-200">
          <button
            type="button"
            disabled={!myTurn || !mustBar}
            onClick={() => setFrom('bar')}
            className={`rounded-lg px-3 py-1 ${from === 'bar' ? 'bg-sky-700' : 'bg-felt-800'} ${mustBar && myTurn ? 'ring-2 ring-brass-400' : ''}`}
          >
            Bar: ⚪ {v.bar[0]} · 🔴 {v.bar[1]}
          </button>
          <button
            type="button"
            disabled={!targets.has('off') || busy}
            onClick={() => from !== null && act({ type: 'move', from, die: targets.get('off') })}
            className={`rounded-lg px-3 py-1 ${targets.has('off') ? 'bg-brass-500 text-felt-950' : 'bg-felt-800'}`}
          >
            Retirar peça
          </button>
        </div>
        <div className="flex">{BOTTOM.map((i) => renderPoint(i, false))}</div>
      </div>
      <ErrorText error={error} />
      <LogList log={v.log} room={room} />
    </div>
  );
}
