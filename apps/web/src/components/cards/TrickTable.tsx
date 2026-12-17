import type { PlayedCard, Room } from '@jogos/shared';
import { type ReactNode, useState } from 'react';
import { nameOf } from '../GameKit';
import { PlayingCard } from './PlayingCard';

/** Mesa de vazas: cartas jogadas na vaza atual (ou a última, esmaecida) com o nome de quem jogou. */
export function TrickTable(props: {
  room: Room;
  trick: PlayedCard[];
  lastTrick: { cards: PlayedCard[]; winner: string } | null;
  turn: string | null;
  extra?: ReactNode;
}) {
  const [showLast, setShowLast] = useState(true);
  const cards = props.trick.length ? props.trick : showLast ? (props.lastTrick?.cards ?? []) : [];
  return (
    <div className="flex w-full flex-col items-center gap-2 rounded-2xl border border-felt-700 bg-felt-800/60 p-2.5">
      <div className="flex min-h-24 flex-wrap items-end justify-center gap-3">
        {cards.length === 0 && (
          <span className="self-center text-sm text-cream-300/70">
            {props.turn ? `Vez de ${nameOf(props.room, props.turn)}` : 'Mesa vazia'}
          </span>
        )}
        {cards.map((t) => (
          <div key={`${t.playerId}-${t.card.id ?? t.card.rank + t.card.suit}`} className="flex flex-col items-center gap-1 text-xs">
            <PlayingCard
              card={t.card}
              highlight={!props.trick.length && props.lastTrick?.winner === t.playerId}
            />
            <span className={props.trick.length ? 'text-cream-200' : 'text-cream-300/60'}>
              {nameOf(props.room, t.playerId)}
            </span>
          </div>
        ))}
      </div>
      {props.extra}
      {props.lastTrick && !props.trick.length && (
        <button type="button" className="text-xs text-cream-300 underline" onClick={() => setShowLast(!showLast)}>
          {showLast ? 'Esconder' : 'Ver'} última vaza (vencida por {nameOf(props.room, props.lastTrick.winner)})
        </button>
      )}
    </div>
  );
}
