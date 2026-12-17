import type { TrucoView } from '@jogos/shared';
import { useState } from 'react';
import { PlayingCard } from '../../../components/cards/PlayingCard';
import { SeatRing } from '../../../components/Seats';
import type { GameModuleProps } from '../../types';
import { availableActions, isManilha, nextRaiseValue, RAISE_NAMES } from '../logic/state';

export function GameBoard({ room, me, hiddenView, sendAction }: GameModuleProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const v = hiddenView as TrucoView | null;

  if (!v) {
    return (
      <p className="text-cream-300">Embaralhando… aguardando o servidor distribuir as cartas.</p>
    );
  }

  const nameOf = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  const actions = availableActions(v);
  const act = async (action: unknown) => {
    setBusy(true);
    setError(null);
    try {
      await sendAction(action);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };
  const raise = nextRaiseValue(v.handValue);
  const tableOrLast = v.table.length ? v.table : v.lastTrick;

  return (
    <SeatRing
      room={room}
      me={me}
      active={v.currentPlayerId ? [v.currentPlayerId] : []}
      extra={(id) =>
        `${v.score[id] ?? 0} pts · ${id === v.me ? v.myHand.length : v.opponentCardCount}🂠`
      }
      contentClassName="max-w-xl"
    >
      {/* mão e valor em disputa */}
      <p className="text-sm text-cream-300">
        Mão {v.handNumber} · vale <strong className="text-cream-100">{v.handValue}</strong>
        {v.winnerId ? ` · vencedor: ${nameOf(v.winnerId)}` : ''}
      </p>

      {/* mesa */}
      <div className="flex min-h-28 w-full items-center justify-center gap-3 rounded-2xl border border-felt-700 bg-felt-800/60 p-2.5">
        <div className="flex flex-col items-center gap-1 text-xs text-cream-300">
          <PlayingCard card={v.vira} small />
          vira
        </div>
        <div className="flex gap-3">
          {tableOrLast.map((p) => (
            <div
              key={`${p.playerId}-${p.card.rank}-${p.card.suit}`}
              className="flex flex-col items-center gap-1 text-xs"
            >
              <PlayingCard card={p.card} highlight={isManilha(p.card, v.vira)} />
              <span className={v.table.length ? 'text-cream-200' : 'text-cream-300/60'}>
                {nameOf(p.playerId)}
              </span>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-1 text-xs text-cream-300">
          {v.trickWinners.map((w, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: ordem das vazas
            <span key={i}>
              {i + 1}ª: {w ? nameOf(w) : 'empate'}
            </span>
          ))}
        </div>
      </div>

      {v.pendingRaise && (
        <div className="rounded-xl bg-clay-600/30 px-4 py-2 text-center">
          <strong>{nameOf(v.pendingRaise.by)}</strong> pediu{' '}
          {RAISE_NAMES[v.pendingRaise.value] ?? v.pendingRaise.value}!
        </div>
      )}

      {/* minha mão */}
      <div className="flex gap-3">
        {v.myHand.map((card, i) => (
          <PlayingCard
            key={`${card.rank}-${card.suit}`}
            card={card}
            highlight={isManilha(card, v.vira)}
            onClick={() => act({ type: 'play', cardIndex: i })}
            disabled={busy || !actions.includes('play')}
          />
        ))}
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {actions.includes('truco') && raise && (
          <button
            type="button"
            className="btn-primary"
            disabled={busy}
            onClick={() => act({ type: 'truco' })}
          >
            {RAISE_NAMES[raise] ?? raise}!
          </button>
        )}
        {actions.includes('accept') && (
          <button
            type="button"
            className="btn-primary"
            disabled={busy}
            onClick={() => act({ type: 'accept' })}
          >
            Aceitar
          </button>
        )}
        {actions.includes('fold') && (
          <button
            type="button"
            className="btn-ghost"
            disabled={busy}
            onClick={() => act({ type: 'fold' })}
          >
            Correr
          </button>
        )}
      </div>

      {error && <p className="text-sm text-clay-400">{error}</p>}

      <ol className="w-full space-y-0.5 text-xs text-cream-300/70">
        {v.log.map((l, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: log append-only
          <li key={i}>
            {l.replaceAll(v.me, nameOf(v.me)).replaceAll(v.opponent, nameOf(v.opponent))}
          </li>
        ))}
      </ol>
    </SeatRing>
  );
}
