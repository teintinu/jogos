import { useEffect, useState } from 'react';
import { SquareGrid } from '../../../components/GameKit';
import { SeatRing } from '../../../components/Seats';
import type { GameModuleProps } from '../../types';
import { usePerfectGame } from '../../usePerfectGame';
import { checkers, legalSeqs } from '../logic/state';

export function GameBoard(props: GameModuleProps) {
  const { state, mySeat, canPlay, legal, play, ensureTurn, reject, activeIds } = usePerfectGame(
    checkers,
    props,
  );
  const [partial, setPartial] = useState<number[]>([]);
  const n = state.n;
  const flip = mySeat === 1;
  useEffect(() => setPartial([]), [state]);

  const candidates = legal.filter((m) => partial.every((p, i) => m.path[i] === p));
  const nextSquares = new Set(
    partial.length
      ? candidates.map((m) => m.path[partial.length]).filter((x) => x !== undefined)
      : legal.map((m) => m.path[0]),
  );
  const mustCapture = canPlay && legalSeqs(state).some((q) => q.captured.length > 0);

  const click = (idx: number) => {
    if (!ensureTurn()) return;
    if (partial.length && legal.some((m) => m.path[0] === idx) && !nextSquares.has(idx)) {
      setPartial([idx]);
      return;
    }
    if (!nextSquares.has(idx)) {
      const piece = state.board[idx];
      if (piece && piece.owner === state.turn) {
        reject(
          mustCapture
            ? 'Captura obrigatória! Jogue com uma peça que captura'
            : 'Essa peça não pode se mover',
        );
      } else if (piece) {
        reject('Essa peça é do adversário — escolha uma das suas');
      } else if (partial.length) {
        reject(
          mustCapture
            ? 'Captura obrigatória (lei da maioria): siga o caminho que captura mais peças'
            : 'Movimento inválido para essa peça',
        );
      }
      setPartial([]);
      return;
    }
    const p = [...partial, idx];
    const exact = legal.filter(
      (m) => m.path.length === p.length && m.path.every((x, i) => x === p[i]),
    );
    const longer = legal.filter(
      (m) => m.path.length > p.length && p.every((x, i) => m.path[i] === x),
    );
    if (exact.length && !longer.length) {
      play({ path: p });
      setPartial([]);
    } else setPartial(p);
  };

  const toIdx = (r: number, c: number) => (flip ? (n - 1 - r) * n + (n - 1 - c) : r * n + c);

  return (
    <SeatRing room={props.room} me={props.me} active={activeIds}>
      <p className="text-sm text-cream-300">
        Você joga com as {mySeat === 0 ? 'brancas' : 'pretas'}
        {canPlay && mustCapture && ' · captura obrigatória!'}
      </p>
      <SquareGrid
        rows={n}
        cols={n}
        maxWidth="32rem"
        onCell={(r, c) => click(toIdx(r, c))}
        cellClass={(r, c) => {
          const idx = toIdx(r, c);
          const dark = (Math.floor(idx / n) + (idx % n)) % 2 === 1;
          const sel = partial.includes(idx);
          const target = canPlay && nextSquares.has(idx);
          const last = state.lastPath?.includes(idx);
          return `${dark ? 'bg-amber-900' : 'bg-amber-100'} ${sel ? 'ring-2 ring-inset ring-sky-400' : ''} ${
            target ? 'ring-2 ring-inset ring-brass-400' : ''
          } ${last && !sel ? 'brightness-125' : ''}`;
        }}
        cell={(r, c) => {
          const p = state.board[toIdx(r, c)];
          if (!p) return null;
          return (
            <span
              className={`flex size-[78%] items-center justify-center rounded-full border-2 text-sm shadow-md ${
                p.owner === 0
                  ? 'border-zinc-300 bg-cream-50 text-amber-700'
                  : 'border-zinc-700 bg-zinc-900 text-brass-400'
              }`}
            >
              {p.king ? '♛' : ''}
            </span>
          );
        }}
      />
      {partial.length > 0 && (
        <button type="button" className="btn-ghost text-sm" onClick={() => setPartial([])}>
          Cancelar seleção
        </button>
      )}
    </SeatRing>
  );
}
