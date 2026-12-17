import type { EscopaView } from '@jogos/shared';
import { useEffect, useState } from 'react';
import { CardRow, DeckPile } from '../../../components/cards/PlayingCard';
import {
  ErrorText,
  LogList,
  nameOf,
  toggle,
  useAction,
  WaitingView,
} from '../../../components/GameKit';
import { SeatRing } from '../../../components/Seats';
import type { GameModuleProps } from '../../types';
import { escopaValue, hasCombo } from '../logic/state';

export function GameBoard({ room, me, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as EscopaView | null;
  const { act, busy, error } = useAction(sendAction);
  const [card, setCard] = useState<number | null>(null);
  const [cap, setCap] = useState<number[]>([]);
  useEffect(() => {
    setCard(null);
    setCap([]);
  }, [v?.turn, v?.table.length, v?.hand.length]);
  if (!v) return <WaitingView />;

  const myTurn = v.turn === v.me;
  const teamOf = (id: string) =>
    v.teams === 2 && v.players.length === 4 ? v.players.indexOf(id) % 2 : v.players.indexOf(id);
  const chosen = card === null ? null : v.hand[card];
  const sum =
    (chosen ? escopaValue(chosen) : 0) +
    cap.reduce((a, i) => {
      const t = v.table[i];
      return a + (t ? escopaValue(t) : 0);
    }, 0);
  const canCapture = chosen ? hasCombo(v.table, 15 - escopaValue(chosen)) : false;

  return (
    <SeatRing
      room={room}
      me={me}
      active={v.turn ? [v.turn] : []}
      team={v.players.length === 4 ? teamOf : undefined}
      extra={(id) => `${v.handCounts[id] ?? 0}🂠 · ${v.scores[teamOf(id)] ?? 0} pts`}
    >
      <p className="text-xs text-cream-300">Até {v.target} pontos</p>
      <div className="flex w-full flex-col items-center gap-2 rounded-2xl border border-felt-700 bg-felt-800/60 p-2.5">
        <div className="flex items-center gap-2.5">
          <DeckPile count={v.deckCount} />
          <CardRow
            cards={v.table}
            selected={cap}
            onCardClick={myTurn && chosen ? (i) => setCap(toggle(cap, i)) : undefined}
            disabled={!myTurn || !chosen || busy}
          />
          {v.table.length === 0 && <span className="text-sm text-cream-300/60">Mesa vazia</span>}
        </div>
        {v.lastPlay && (
          <p className="text-xs text-cream-300">
            {nameOf(room, v.lastPlay.playerId)} jogou {v.lastPlay.card.rank}
            {v.lastPlay.captured.length
              ? ` e capturou ${v.lastPlay.captured.length} carta(s)`
              : ' na mesa'}
            {v.lastPlay.escova && ' — ESCOVA! 🧹'}
          </p>
        )}
      </div>
      {myTurn && (
        <p className="text-sm text-cream-200">
          {chosen
            ? cap.length
              ? `Soma: ${sum} ${sum === 15 ? '✅' : '(precisa dar 15)'}`
              : canCapture
                ? 'Selecione cartas da mesa para somar 15, ou descarte.'
                : 'Sem 15 possível com essa carta — descarte na mesa.'
            : 'Escolha uma carta da sua mão.'}
        </p>
      )}
      <CardRow
        cards={v.hand}
        selected={card === null ? [] : [card]}
        onCardClick={
          myTurn
            ? (i) => {
                setCard(i === card ? null : i);
                setCap([]);
              }
            : undefined
        }
        disabled={!myTurn || busy}
      />
      {myTurn && chosen && (
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-primary"
            disabled={busy || !cap.length || sum !== 15}
            onClick={() => act({ type: 'play', card, capture: cap })}
          >
            Capturar
          </button>
          <button
            type="button"
            className="btn-ghost"
            disabled={busy}
            onClick={() => act({ type: 'play', card, capture: [] })}
          >
            Descartar na mesa
          </button>
        </div>
      )}
      {v.lastHandSummary && (
        <details className="w-full rounded-xl bg-felt-900 p-3 text-xs text-cream-300">
          <summary className="cursor-pointer">Pontuação da última mão</summary>
          <ul className="mt-1 list-disc pl-4">
            {v.lastHandSummary.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </details>
      )}
      <ErrorText error={error} />
      <LogList log={v.log} room={room} />
    </SeatRing>
  );
}
