import type { SheddingView } from '@jogos/shared';
import { type ReactNode, useEffect, useState } from 'react';
import type { GameModuleProps } from '../games/types';
import { DeckPile } from './cards/PlayingCard';
import { ErrorText, LogList, nameOf, useAction, WaitingView } from './GameKit';
import { SeatRing } from './Seats';

/** Tabuleiro genérico de jogos de descarte (Quatro Cores, Mau Mau). */
export function SheddingBoard<C, W extends string>(props: {
  game: GameModuleProps;
  renderCard: (
    card: C,
    opts: { onClick?: () => void; disabled?: boolean; small?: boolean; chosen?: W },
  ) => ReactNode;
  isWild: (card: C) => boolean;
  choices: readonly W[];
  choiceLabel: (w: W) => ReactNode;
  lastCallName: string;
}) {
  const { room, me, hiddenView, sendAction } = props.game;
  const v = hiddenView as SheddingView<C, W> | null;
  const { act, busy, error } = useAction(sendAction);
  const [wildIdx, setWildIdx] = useState<number | null>(null);
  const [lastCall, setLastCall] = useState(false);
  useEffect(() => {
    setWildIdx(null);
    setLastCall(false);
  }, [v?.turn, v?.hand.length]);
  if (!v) return <WaitingView />;

  const myTurn = v.turn === v.me;
  const play = (i: number, choose?: W) => act({ type: 'play', card: i, choose, last: lastCall });
  const click = (i: number) => {
    const card = v.hand[i] as C;
    if (props.isWild(card)) setWildIdx(i);
    else void play(i);
  };

  return (
    <SeatRing
      room={room}
      me={me}
      active={v.turn ? [v.turn] : []}
      extra={(id) => `${v.handCounts[id] ?? 0}🂠`}
    >
      <p className="text-xs text-cream-300">
        Sentido: {v.direction === 1 ? '↻ horário' : '↺ anti-horário'} · Em vigor:{' '}
        {props.choiceLabel(v.current)}
      </p>
      <div className="flex items-center gap-3 rounded-2xl border border-felt-700 bg-felt-800/60 p-2.5">
        <DeckPile
          count={v.deckCount}
          onClick={myTurn && !v.drewThisTurn ? () => act({ type: 'draw' }) : undefined}
          disabled={busy}
          label={v.pendingDraw ? `Comprar ${v.pendingDraw}` : 'Comprar'}
        />
        {props.renderCard(v.top, { chosen: v.current })}
      </div>
      {myTurn && v.pendingDraw > 0 && (
        <p className="text-sm text-clay-400">
          Você precisa comprar {v.pendingDraw} — ou rebater com uma carta de compra.
        </p>
      )}
      {!myTurn && v.turn && <p className="text-sm text-cream-300">Vez de {nameOf(room, v.turn)}</p>}

      <div className="flex flex-wrap justify-center gap-1.5">
        {v.hand.map((c, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: posição na mão
          <span key={i}>
            {props.renderCard(c, {
              onClick: () => click(i),
              disabled: busy || !v.playable.includes(i),
            })}
          </span>
        ))}
      </div>

      {wildIdx !== null && (
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl bg-felt-800 p-2">
          <span className="text-sm text-cream-300">Escolha:</span>
          {props.choices.map((w) => (
            <button key={w} type="button" className="btn-ghost" onClick={() => play(wildIdx, w)}>
              {props.choiceLabel(w)}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-2">
        {myTurn && v.hand.length === 2 && (
          <label className="flex items-center gap-2 rounded-xl bg-brass-500/20 px-3 py-1.5 text-sm text-brass-400">
            <input
              type="checkbox"
              checked={lastCall}
              onChange={(e) => setLastCall(e.target.checked)}
            />
            Gritar “{props.lastCallName}” ao jogar
          </label>
        )}
        {myTurn && v.drewThisTurn && (
          <button
            type="button"
            className="btn-ghost"
            disabled={busy}
            onClick={() => act({ type: 'pass' })}
          >
            Passar a vez
          </button>
        )}
      </div>
      <ErrorText error={error} />
      <LogList log={v.log} room={room} />
    </SeatRing>
  );
}
