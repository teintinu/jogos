import type { PifeView } from '@jogos/shared';
import { useEffect, useState } from 'react';
import { CardRow, DeckPile, PlayingCard } from '../../../components/cards/PlayingCard';
import { ErrorText, LogList, nameOf, useAction, WaitingView } from '../../../components/GameKit';
import { SeatRing } from '../../../components/Seats';
import type { GameModuleProps } from '../../types';
import { canKnock } from '../logic/state';

export function GameBoard({ room, me, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as PifeView | null;
  const { act, busy, error } = useAction(sendAction);
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [v?.hand.length, v?.phase]);
  if (!v) return <WaitingView />;
  const myTurn = v.turn === v.me;
  const knockable =
    sel !== null && v.phase === 'discard' && canKnock(v.hand.filter((_, i) => i !== sel));

  return (
    <SeatRing
      room={room}
      me={me}
      active={v.turn ? [v.turn] : []}
      extra={(id) => `${v.handCounts[id] ?? 0}🂠`}
    >
      <div className="flex items-center gap-3 rounded-2xl border border-felt-700 bg-felt-800/60 p-2.5">
        <DeckPile
          count={v.deckCount}
          onClick={
            myTurn && v.phase === 'draw' ? () => act({ type: 'draw', from: 'deck' }) : undefined
          }
          disabled={busy}
        />
        <div className="flex flex-col items-center gap-1 text-xs text-cream-300">
          {v.discardTop ? (
            <PlayingCard
              card={v.discardTop}
              size="sm"
              onClick={
                myTurn && v.phase === 'draw'
                  ? () => act({ type: 'draw', from: 'discard' })
                  : undefined
              }
              disabled={busy}
            />
          ) : (
            <span className="h-16 w-11 rounded-lg border border-dashed border-felt-600" />
          )}
          Lixo
        </div>
      </div>
      <p className="text-sm text-cream-200">
        {v.phase === 'over'
          ? `${nameOf(room, v.winnerId)} bateu!`
          : myTurn
            ? v.phase === 'draw'
              ? 'Compre do monte ou do lixo.'
              : 'Escolha uma carta para descartar (ou bater).'
            : `Vez de ${nameOf(room, v.turn)}`}
      </p>
      <CardRow
        cards={v.hand}
        selected={sel === null ? [] : [sel]}
        onCardClick={
          myTurn && v.phase === 'discard' ? (i) => setSel(i === sel ? null : i) : undefined
        }
        disabled={!myTurn || v.phase !== 'discard' || busy}
      />
      {myTurn && v.phase === 'discard' && sel !== null && (
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-ghost"
            disabled={busy}
            onClick={() => act({ type: 'discard', card: sel })}
          >
            Descartar
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={busy || !knockable}
            onClick={() => act({ type: 'knock', card: sel })}
          >
            Bater!
          </button>
        </div>
      )}
      {v.winningGroups && (
        <div className="flex flex-wrap justify-center gap-2.5">
          {v.winningGroups.map((g, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: grupos fixos
            <CardRow key={i} cards={g} size="sm" />
          ))}
        </div>
      )}
      <ErrorText error={error} />
      <LogList log={v.log} room={room} />
    </SeatRing>
  );
}
