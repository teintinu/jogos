import { useEffect, useState } from 'react';
import { SeatRing } from '../../../components/Seats';
import type { GameModuleProps } from '../../types';
import { usePerfectGame } from '../../usePerfectGame';
import { COORDS, type MorrisMove, morris, piecesOf } from '../logic/state';

const COLORS = ['#f8fafc', '#111827'];

export function GameBoard(props: GameModuleProps) {
  const { state, mySeat, canPlay, legal, play, ensureTurn, reject, activeIds } = usePerfectGame(
    morris,
    props,
  );
  const [from, setFrom] = useState<number | null>(null);
  const [to, setTo] = useState<number | null>(null);
  useEffect(() => {
    setFrom(null);
    setTo(null);
  }, [state]);

  const placing = (state.inHand[state.turn as 0 | 1] ?? 0) > 0;
  const matching = (m: MorrisMove) =>
    (from === null || m.from === from) && (to === null || m.to === to);
  const cand = legal.filter(matching);

  let clickable: Set<number>;
  let stage: 'from' | 'to' | 'remove';
  if (to !== null) {
    stage = 'remove';
    clickable = new Set(cand.flatMap((m) => (m.remove === undefined ? [] : [m.remove])));
  } else if (placing || from !== null) {
    stage = 'to';
    clickable = new Set(cand.map((m) => m.to));
  } else {
    stage = 'from';
    clickable = new Set(legal.flatMap((m) => (m.from === null ? [] : [m.from])));
  }

  const click = (p: number) => {
    if (!ensureTurn()) return;
    const at = state.board[p];
    if (stage === 'from') {
      if (clickable.has(p)) setFrom(p);
      else if (at === mySeat) reject('Essa peça não pode se mover (sem casa vizinha livre)');
      else
        reject(
          at === null || at === undefined
            ? 'Escolha uma das suas peças para mover'
            : 'Essa peça é do adversário',
        );
      return;
    }
    if (stage === 'to') {
      if (!clickable.has(p)) {
        if (!placing && at === mySeat) setFrom(p);
        else if (at !== null && at !== undefined) reject('Casa ocupada');
        else reject(placing ? 'Casa inválida' : 'Só pode andar para uma casa vizinha livre');
        return;
      }
      const opts = cand.filter((m) => m.to === p);
      if (opts.length === 1 && opts[0]?.remove === undefined) play(opts[0] as MorrisMove);
      else setTo(p);
      return;
    }
    if (clickable.has(p)) play({ from: placing ? null : from, to: to as number, remove: p });
    else if (at === mySeat || at === null || at === undefined)
      reject('Trilha! Remova uma peça do adversário');
    else reject('Peças em trilha só podem ser removidas se não houver outras');
  };

  const S = 6;
  const pos = (i: number) => {
    const [x, y] = COORDS[i] as [number, number];
    return { cx: 10 + (x * 80) / S, cy: 10 + (y * 80) / S };
  };
  const linesPath = [0, 1, 2]
    .map((sq) => {
      const a = 10 + (sq * 80) / S;
      const w = 80 - (2 * sq * 80) / S;
      return `M${a} ${a}h${w}v${w}h${-w}Z`;
    })
    .join(' ');

  return (
    <SeatRing room={props.room} me={props.me} active={activeIds}>
      <p className="text-center text-sm text-cream-300">
        Você: {mySeat === 0 ? 'brancas' : 'pretas'} · Para colocar: {state.inHand[0]} brancas /{' '}
        {state.inHand[1]} pretas · No tabuleiro: {piecesOf(state.board, 0)} ×{' '}
        {piecesOf(state.board, 1)}
        {canPlay && stage === 'remove' && (
          <strong className="block text-brass-400">Trilha! Escolha uma peça para remover.</strong>
        )}
      </p>
      <svg
        viewBox="0 0 100 100"
        className="w-full max-w-md rounded-2xl bg-amber-200"
        role="img"
        aria-label="Tabuleiro da trilha"
      >
        <path d={linesPath} fill="none" stroke="#78350f" strokeWidth="0.8" />
        <path d="M50 10V36.7M50 63.3V90M10 50H36.7M63.3 50H90" stroke="#78350f" strokeWidth="0.8" />
        {COORDS.map((_, i) => {
          const { cx, cy } = pos(i);
          const v = state.board[i];
          const isSel = i === from || i === to;
          const isClick = canPlay && clickable.has(i);
          return (
            // biome-ignore lint/a11y/noStaticElementInteractions: ponto do tabuleiro SVG
            // biome-ignore lint/a11y/useKeyWithClickEvents: alternativa por teclado não aplicável ao SVG
            <g key={i} onClick={() => click(i)} className={isClick ? 'cursor-pointer' : ''}>
              <circle
                cx={cx}
                cy={cy}
                r={isClick ? 3.2 : 1.6}
                fill={isClick ? '#c99a3a' : '#78350f'}
                opacity={isClick ? 0.6 : 1}
              />
              {v !== null && v !== undefined && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={4}
                  fill={COLORS[v]}
                  stroke={isSel ? '#38bdf8' : isClick ? '#dc2626' : '#78350f'}
                  strokeWidth={isSel || isClick ? 1 : 0.4}
                />
              )}
            </g>
          );
        })}
      </svg>
    </SeatRing>
  );
}
