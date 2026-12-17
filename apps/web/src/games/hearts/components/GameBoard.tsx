import type { HeartsView } from '@jogos/shared';
import { useEffect, useState } from 'react';
import { CardRow } from '../../../components/cards/PlayingCard';
import { TrickTable } from '../../../components/cards/TrickTable';
import { ErrorText, LogList, toggle, useAction, WaitingView } from '../../../components/GameKit';
import { SeatRing } from '../../../components/Seats';
import type { GameModuleProps } from '../../types';
import { PASS_LABEL } from '../logic/state';

export function GameBoard({ room, me, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as HeartsView | null;
  const { act, busy, error } = useAction(sendAction);
  const [sel, setSel] = useState<number[]>([]);
  useEffect(() => setSel([]), [v?.handNumber, v?.phase]);
  if (!v) return <WaitingView />;

  const passing = v.phase === 'pass' && !v.passed[v.me];
  return (
    <SeatRing
      room={room}
      me={me}
      active={
        v.phase === 'pass'
          ? room.players.filter((p) => !v.passed[p.id]).map((p) => p.id)
          : v.turn
            ? [v.turn]
            : []
      }
      extra={(id) =>
        `${v.scores[id] ?? 0} pts · mão ${v.handPoints[id] ?? 0} · ${v.handCounts[id] ?? 0}🂠`
      }
    >
      <p className="text-xs text-cream-300">
        Mão {v.handNumber} · até {v.target} pontos (menor pontuação vence)
        {v.heartsBroken ? ' · ♥ quebrado' : ''}
      </p>
      {v.phase === 'pass' ? (
        <p className="text-center text-sm text-cream-200">
          {passing
            ? `Escolha 3 cartas para passar ${PASS_LABEL[v.passDir]} (${sel.length}/3)`
            : 'Cartas escolhidas. Aguardando os outros…'}
        </p>
      ) : (
        <TrickTable room={room} trick={v.trick} lastTrick={v.lastTrick} turn={v.turn} />
      )}
      {v.received.length > 0 && v.phase === 'play' && v.handCounts[v.me] === 13 && (
        <p className="text-xs text-cream-300">
          Você recebeu: {v.received.map((c) => `${c.rank}${c.suit[0]}`).join(' ')}
        </p>
      )}
      <CardRow
        cards={v.hand}
        selected={sel}
        onCardClick={(i) => {
          if (passing) setSel(sel.includes(i) || sel.length < 3 ? toggle(sel, i) : sel);
          else if (v.playable.includes(i)) void act({ type: 'play', card: i });
        }}
        disabled={(i) => busy || (passing ? false : !v.playable.includes(i))}
      />
      {passing && (
        <button
          type="button"
          className="btn-primary"
          disabled={busy || sel.length !== 3}
          onClick={() => act({ type: 'pass', cards: sel })}
        >
          Passar cartas
        </button>
      )}
      <ErrorText error={error} />
      <LogList log={v.log} room={room} />
    </SeatRing>
  );
}
