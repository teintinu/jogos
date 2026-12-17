import type { BurroView } from '@jogos/shared';
import { CardRow, DeckPile } from '../../../components/cards/PlayingCard';
import { TrickTable } from '../../../components/cards/TrickTable';
import { ErrorText, LogList, useAction, WaitingView } from '../../../components/GameKit';
import { SeatRing } from '../../../components/Seats';
import type { GameModuleProps } from '../../types';
import { suitLabel } from '../logic/state';

export function GameBoard({ room, me, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as BurroView | null;
  const { act, busy, error } = useAction(sendAction);
  if (!v) return <WaitingView />;
  const myTurn = v.turn === v.me;
  return (
    <SeatRing
      room={room}
      me={me}
      active={v.turn ? [v.turn] : []}
      extra={(id) =>
        v.loser === id
          ? '🫏 burro'
          : v.finished.includes(id)
            ? '✅ salvo'
            : v.passed.includes(id)
              ? 'passou'
              : `${v.handCounts[id] ?? 0}🂠`
      }
    >
      <TrickTable
        room={room}
        trick={v.trick}
        lastTrick={null}
        turn={v.turn}
        extra={
          <div className="flex items-center gap-3 text-xs text-cream-300">
            <DeckPile count={v.deckCount} />
            {v.leadSuit && <span>Naipe da rodada: {suitLabel(v.leadSuit)}</span>}
          </div>
        }
      />
      {myTurn && v.mustDraw && (
        <div className="flex flex-col items-center gap-2">
          <p className="text-sm text-clay-400">Você não tem o naipe.</p>
          {v.deckCount > 0 ? (
            <button
              type="button"
              className="btn-primary"
              disabled={busy}
              onClick={() => act({ type: 'draw' })}
            >
              Comprar do monte
            </button>
          ) : (
            <button
              type="button"
              className="btn-ghost"
              disabled={busy}
              onClick={() => act({ type: 'pass' })}
            >
              Monte vazio — passar a rodada
            </button>
          )}
        </div>
      )}
      <CardRow
        cards={v.hand}
        onCardClick={(i) => void act({ type: 'play', card: i })}
        disabled={(i) => busy || !v.playable.includes(i)}
      />
      <ErrorText error={error} />
      <LogList log={v.log} room={room} />
    </SeatRing>
  );
}
