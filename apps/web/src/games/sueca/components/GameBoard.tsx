import type { SuecaView } from '@jogos/shared';
import { CardRow, PlayingCard } from '../../../components/cards/PlayingCard';
import { TrickTable } from '../../../components/cards/TrickTable';
import { ErrorText, LogList, nameOf, useAction, WaitingView } from '../../../components/GameKit';
import { SeatRing } from '../../../components/Seats';
import type { GameModuleProps } from '../../types';
import { SUIT_NAME, teamOfSeat } from '../logic/state';

export function GameBoard({ room, me, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as SuecaView | null;
  const { act, busy, error } = useAction(sendAction);
  if (!v) return <WaitingView />;
  return (
    <SeatRing
      room={room}
      me={me}
      active={v.turn ? [v.turn] : []}
      team={(id) => teamOfSeat(v.players, id)}
      extra={(id) => `${v.handCounts[id] ?? 0}🂠`}
    >
      <div className="flex flex-wrap items-center justify-center gap-2.5 text-sm">
        <span>
          Bandeiras: <strong className="text-sky-300">{v.games[0]}</strong> ×{' '}
          <strong className="text-rose-300">{v.games[1]}</strong> (até {v.target})
        </span>
        <span>
          Pontos nesta mão: {v.handPoints[0]} × {v.handPoints[1]}
        </span>
        <span className="flex items-center gap-1">
          Trunfo: <PlayingCard card={v.trump} size="xs" /> {SUIT_NAME[v.trump.suit]} (
          {nameOf(room, v.trumpHolder)})
        </span>
      </div>
      <TrickTable room={room} trick={v.trick} lastTrick={v.lastTrick} turn={v.turn} />
      <CardRow
        cards={v.hand}
        onCardClick={(i) => void act({ type: 'play', card: i })}
        disabled={(i) => busy || !v.playable.includes(i)}
        highlight={(c) => c.suit === v.trump.suit}
      />
      <ErrorText error={error} />
      <LogList log={v.log} room={room} />
    </SeatRing>
  );
}
