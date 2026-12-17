import type { SpyView } from '@jogos/shared';
import { useState } from 'react';
import { ErrorText, nameOf, useAction, WaitingView } from '../../../components/GameKit';
import type { GameModuleProps } from '../../types';
import { SPY_TIPS } from '../logic/state';

export function GameBoard({ room, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as SpyView | null;
  const { act, busy, error } = useAction(sendAction);
  const [guessing, setGuessing] = useState(false);
  if (!v) return <WaitingView />;

  const voted = v.myVote !== undefined;
  return (
    <div className="flex w-full flex-col items-center gap-2.5">
      <p className="text-sm text-cream-300">
        Rodada {v.round}/{v.totalRounds} · {room.players.map((p) => `${p.name} ${v.scores[p.id] ?? 0}`).join(' · ')}
      </p>
      {!v.over && (
        <div className={`w-full max-w-sm rounded-2xl p-3 text-center ${v.isSpy ? 'bg-rose-900/40' : 'bg-sky-900/40'}`}>
          {v.isSpy ? (
            <>
              <p className="text-4xl">🕵️</p>
              <p className="font-display text-xl text-cream-50">Você é o espião!</p>
              <p className="text-sm text-cream-200">Descubra o local sem se entregar.</p>
            </>
          ) : (
            <>
              <p className="text-sm text-cream-300">O local é</p>
              <p className="font-display text-2xl text-cream-50">{v.location}</p>
              <p className="text-xs text-cream-300">Um dos jogadores é o espião e não sabe disso.</p>
            </>
          )}
        </div>
      )}

      {!v.over && (
        <div className="w-full max-w-md">
          <p className="mb-2 text-center text-sm text-brass-400">
            {voted ? 'Voto registrado. Aguardando os outros…' : 'Converse no chat e vote em quem você acha que é o espião.'}
          </p>
          {!voted && (
            <div className="grid grid-cols-2 gap-2">
              {room.players
                .filter((p) => p.id !== v.me)
                .map((p) => (
                  <button key={p.id} type="button" disabled={busy} className="btn-ghost border border-felt-600" onClick={() => act({ type: 'vote', target: p.id })}>
                    {p.name}
                  </button>
                ))}
            </div>
          )}
          <p className="mt-2 text-center text-xs text-cream-300">
            Já votaram: {room.players.filter((p) => v.voted[p.id]).map((p) => p.name).join(', ') || 'ninguém'}
          </p>
        </div>
      )}

      {v.isSpy && !v.over && (
        <div className="w-full">
          <button type="button" className="btn-ghost mx-auto block" onClick={() => setGuessing(!guessing)}>
            {guessing ? 'Fechar' : '🎯 Revelar-se e adivinhar o local'}
          </button>
          {guessing && (
            <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {v.locations.map((l) => (
                <button key={l} type="button" disabled={busy} className="rounded-lg bg-felt-800 px-2 py-1 text-sm hover:bg-felt-700" onClick={() => act({ type: 'guess', location: l })}>
                  {l}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {!v.isSpy && !v.over && (
        <details className="w-full text-xs text-cream-300">
          <summary className="cursor-pointer">Todos os locais possíveis</summary>
          <p className="mt-1">{v.locations.join(' · ')}</p>
        </details>
      )}

      {v.history.length > 0 && (
        <ul className="w-full space-y-1 text-sm">
          {v.history.map((h, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: histórico
            <li key={i} className="rounded-lg bg-felt-900 px-3 py-1.5">
              Rodada {i + 1}: {h.location} — espião {nameOf(room, h.spy)} {h.how} ({h.winner === 'espiao' ? 'espião venceu' : 'locais venceram'})
            </li>
          ))}
        </ul>
      )}
      <ul className="text-xs text-cream-300/70">
        {SPY_TIPS.map((t) => (
          <li key={t}>💡 {t}</li>
        ))}
      </ul>
      <ErrorText error={error} />
    </div>
  );
}
