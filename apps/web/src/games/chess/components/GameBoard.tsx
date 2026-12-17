import { useEffect, useState } from 'react';
import { SquareGrid } from '../../../components/GameKit';
import { SeatRing } from '../../../components/Seats';
import type { GameModuleProps } from '../../types';
import { usePerfectGame } from '../../usePerfectGame';
import {
  type ChessMove,
  chess,
  END_TEXT,
  GLYPH,
  illegalReason,
  inCheck,
  kingSquare,
  type Promotion,
  snailStep,
  sqName,
  stuckReason,
} from '../logic/state';

export function GameBoard(props: GameModuleProps) {
  const { state, mySeat, canPlay, legal, play, ensureTurn, reject, activeIds } = usePerfectGame(
    chess,
    props,
  );
  const [sel, setSel] = useState<string | null>(null);
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null);
  useEffect(() => {
    setSel(null);
    setPromo(null);
  }, [state]);

  const flip = mySeat === 1;
  const toIdx = (r: number, c: number) => (flip ? (7 - r) * 8 + (7 - c) : r * 8 + c);
  const targets = new Set(legal.filter((m) => m.from === sel).map((m) => m.to));
  const fromSquares = new Set(legal.map((m) => m.from));
  const checkSq = inCheck(state) ? kingSquare(state.board, state.turn) : -1;
  const myColor = mySeat === 0 ? 'w' : 'b';

  // Onde o caracol iria se EU jogasse agora (ele persegue o rei de quem joga)
  const snailNext =
    state.snail !== null && canPlay
      ? snailStep(state.board, state.snail, kingSquare(state.board, myColor))
      : null;

  const click = (idx: number) => {
    if (!ensureTurn()) return;
    const name = sqName(idx);
    if (sel && targets.has(name)) {
      const options = legal.filter((m) => m.from === sel && m.to === name);
      if (options.some((m) => m.promotion)) setPromo({ from: sel, to: name });
      else play({ from: sel, to: name });
      return;
    }
    if (fromSquares.has(name)) return setSel(name === sel ? null : name);
    const piece = state.board[idx];
    const mine = !!piece && piece[0] === state.turn;
    if (mine) {
      setSel(null);
      return reject(stuckReason(state));
    }
    if (sel) {
      reject(illegalReason(state, sel, name));
      return setSel(null);
    }
    if (piece) reject('Essa peça é do adversário — escolha uma das suas');
  };

  return (
    <SeatRing room={props.room} me={props.me} active={activeIds}>
      {state.snail !== null && (
        <p className="max-w-md text-center text-xs text-cream-300">
          🐌 Variante Caracol: depois do seu lance, o caracol anda 1 casa atrás do{' '}
          <strong>seu</strong> rei.
          {snailNext !== null && ' A casa marcada em vermelho mostra para onde ele iria agora.'}
        </p>
      )}
      <SquareGrid
        rows={8}
        cols={8}
        maxWidth="32rem"
        onCell={(r, c) => click(toIdx(r, c))}
        label={(r, c) => sqName(toIdx(r, c))}
        cellClass={(r, c) => {
          const i = toIdx(r, c);
          const name = sqName(i);
          const dark = (Math.floor(i / 8) + (i % 8)) % 2 === 1;
          const last = state.last && (state.last.from === i || state.last.to === i);
          return `relative text-[2rem] leading-none sm:text-[2.6rem] ${dark ? 'bg-amber-800' : 'bg-amber-100'} ${
            last ? 'shadow-[inset_0_0_0_100px_rgba(250,204,21,0.35)]' : ''
          } ${sel === name ? 'ring-2 ring-inset ring-sky-400' : ''} ${i === checkSq ? 'bg-red-500' : ''} ${
            i === snailNext && i !== state.snail
              ? 'shadow-[inset_0_0_0_3px_rgba(220,38,38,0.8)]'
              : ''
          }`;
        }}
        cell={(r, c) => {
          const i = toIdx(r, c);
          const p = state.board[i];
          const name = sqName(i);
          return (
            <>
              {p && (
                <span
                  className={
                    p[0] === 'w'
                      ? 'text-white [text-shadow:0_0_2px_#000,0_0_1px_#000]'
                      : 'text-zinc-900'
                  }
                >
                  {GLYPH[p]}
                </span>
              )}
              {state.snail === i && (
                <span className="text-2xl sm:text-3xl" aria-label="caracol">
                  🐌
                </span>
              )}
              {targets.has(name) && (
                <span
                  className={`absolute rounded-full ${p ? 'inset-1 border-4 border-sky-500/60' : 'size-3 bg-sky-500/60'}`}
                />
              )}
            </>
          );
        }}
      />
      {promo && (
        <div className="flex items-center gap-2 rounded-xl bg-felt-800 p-2">
          <span className="text-sm text-cream-300">Promover para:</span>
          {(['q', 'r', 'b', 'n'] as Promotion[]).map((p) => (
            <button
              key={p}
              type="button"
              className="rounded-lg bg-amber-100 px-2 text-3xl text-zinc-900"
              onClick={() => play({ ...promo, promotion: p } as ChessMove)}
            >
              {GLYPH[`${myColor}${p.toUpperCase()}` as keyof typeof GLYPH]}
            </button>
          ))}
        </div>
      )}
      {state.end && (
        <p className="font-display text-lg text-brass-400">{END_TEXT[state.end.reason]}</p>
      )}
      {state.san.length > 0 && (
        <ol className="flex max-h-28 w-full max-w-md flex-wrap gap-x-3 gap-y-0.5 overflow-y-auto text-sm text-cream-300">
          {Array.from({ length: Math.ceil(state.san.length / 2) }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: lista de lances
            <li key={i}>
              <span className="text-cream-300/50">{i + 1}.</span> {state.san[2 * i]}{' '}
              {state.san[2 * i + 1] ?? ''}
            </li>
          ))}
        </ol>
      )}
    </SeatRing>
  );
}
