import type { BiscaView } from '@jogos/shared';
import { CardRow, DeckPile, PlayingCard } from '../../../components/cards/PlayingCard';
import { TrickTable } from '../../../components/cards/TrickTable';
import { ErrorText, LogList, useAction, WaitingView } from '../../../components/GameKit';
import { SeatRing } from '../../../components/Seats';
import type { GameModuleProps } from '../../types';
import { SUIT_NAME } from '../logic/state';

export function GameBoard({ room, me, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as BiscaView | null;
  const { act, busy, error } = useAction(sendAction);
  if (!v) return <WaitingView />;
  const teamOf = (id: string) =>
    v.teams === 2 && v.players.length === 4 ? v.players.indexOf(id) % 2 : v.players.indexOf(id);
  return (
    <SeatRing
      room={room}
      me={me}
      active={v.turn ? [v.turn] : []}
      team={v.players.length === 4 ? teamOf : undefined}
      extra={(id) => `${v.handCounts[id] ?? 0}🂠 · ${v.handPoints[teamOf(id)] ?? 0} pts`}
    >
      <p className="text-xs text-cream-300">
        Vitórias: {v.wins[0] ?? 0} × {v.wins[1] ?? 0} (até {v.target})
      </p>
      <TrickTable
        room={room}
        trick={v.trick}
        lastTrick={v.lastTrick}
        turn={v.turn}
        extra={
          <div className="flex items-center gap-2.5 text-xs text-cream-300">
            <DeckPile count={v.deckCount} />
            <span className="flex flex-col items-center gap-1">
              <PlayingCard card={v.trump} size="sm" />
              trunfo: {SUIT_NAME[v.trumpSuit]}
            </span>
          </div>
        }
      />
      <CardRow
        cards={v.hand}
        onCardClick={(i) => void act({ type: 'play', card: i })}
        disabled={() => busy || !v.playable.length}
        highlight={(c) => c.suit === v.trumpSuit}
      />
      <ErrorText error={error} />
      <LogList log={v.log} room={room} />
    </SeatRing>
  );
}
