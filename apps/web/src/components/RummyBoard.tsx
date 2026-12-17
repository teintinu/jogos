import type { RummyView } from '@jogos/shared';
import { useEffect, useState } from 'react';
import type { GameModuleProps } from '../games/types';
import { CardRow, DeckPile, PlayingCard } from './cards/PlayingCard';
import { ErrorText, LogList, nameOf, toggle, useAction, WaitingView } from './GameKit';
import { SeatRing } from './Seats';

/** Tabuleiro compartilhado de Buraco e Tranca. */
export function RummyBoard({ game, tranca }: { game: GameModuleProps; tranca?: boolean }) {
  const { room, me, hiddenView, sendAction } = game;
  const v = hiddenView as RummyView | null;
  const { act, busy, error } = useAction(sendAction);
  const [sel, setSel] = useState<number[]>([]);
  useEffect(() => setSel([]), [v?.hand.length, v?.turn, v?.phase]);
  if (!v) return <WaitingView />;

  const myTurn = v.turn === v.me;
  const playing = myTurn && v.phase === 'play';
  const teamOf = (id: string) =>
    v.teams === 2 && v.players.length === 4 ? v.players.indexOf(id) % 2 : v.players.indexOf(id);
  const teamName = (t: number) =>
    v.players.length === 4 ? `Dupla ${t + 1}` : nameOf(room, v.players[t]);

  return (
    <SeatRing
      room={room}
      me={me}
      active={v.turn ? [v.turn] : []}
      team={v.teams === 2 && v.players.length === 4 ? teamOf : undefined}
      extra={(id) =>
        `${v.handCounts[id] ?? 0}🂠${
          v.teams === 2 && v.players.length === 4 ? ` · dupla ${teamOf(id) + 1}` : ''
        }`
      }
    >
      <p className="text-center text-xs text-cream-300">
        Mão {v.handNumber} · placar: {v.scores.map((s, t) => `${teamName(t)} ${s}`).join(' × ')} ·
        meta {v.target}
      </p>

      <div className="flex w-full flex-wrap items-start justify-center gap-3 rounded-2xl border border-felt-700 bg-felt-800/60 p-2.5">
        <DeckPile
          count={v.deckCount}
          onClick={
            myTurn && v.phase === 'draw' ? () => act({ type: 'draw', from: 'deck' }) : undefined
          }
          disabled={busy}
        />
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            disabled={!myTurn || v.phase !== 'draw' || busy || !v.discard.length || v.discardLocked}
            onClick={() => act({ type: 'draw', from: 'discard' })}
            className="flex min-h-16 min-w-11 -space-x-7 rounded-lg p-1 transition enabled:hover:bg-felt-700 disabled:opacity-90"
            aria-label="Pegar o lixo"
          >
            {v.discard.length ? (
              v.discard.slice(-8).map((c) => <PlayingCard key={c.id} card={c} size="sm" />)
            ) : (
              <span className="h-16 w-11 rounded-lg border border-dashed border-felt-600" />
            )}
          </button>
          <span className="text-xs text-cream-300">
            Lixo ({v.discard.length}) {v.discardLocked && '🔒 trancado'}
          </span>
        </div>
        <div className="flex flex-col items-center gap-1 text-xs text-cream-300">
          <span className="text-2xl">⚰️ × {v.mortosLeft}</span>
          mortos · {v.mortoTaken.map((m, t) => `${teamName(t)}: ${m ? 'pegou' : '—'}`).join(' · ')}
          {tranca && <span>3 vermelhos: {v.redThrees.join(' × ')}</span>}
        </div>
      </div>

      {v.games.map((teamGames, t) => (
        <section key={`team-${t}`} className="w-full">
          <h3 className="mb-1 text-sm text-cream-200">
            Jogos — {teamName(t)} {t === v.myTeam && '(você)'}
          </h3>
          {teamGames.length === 0 ? (
            <p className="text-xs text-cream-300/60">Nenhum jogo baixado.</p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {teamGames.map((g, gi) => {
                const canAdd = playing && t === v.myTeam && sel.length > 0;
                return (
                  <button
                    // biome-ignore lint/suspicious/noArrayIndexKey: jogos só crescem
                    key={gi}
                    type="button"
                    disabled={!canAdd || busy}
                    onClick={() => act({ type: 'add', game: gi, cards: sel })}
                    className={`flex -space-x-5 rounded-xl border p-1.5 ${
                      g.canastra
                        ? g.clean
                          ? 'border-brass-400 bg-brass-500/15'
                          : 'border-sky-400 bg-sky-500/10'
                        : 'border-felt-700'
                    } ${canAdd ? 'cursor-pointer hover:ring-2 hover:ring-brass-400' : ''}`}
                    title={g.canastra ? (g.clean ? 'Canastra limpa' : 'Canastra suja') : 'Jogo'}
                  >
                    {g.cards.map((c) => (
                      <PlayingCard key={c.id} card={c} size="xs" />
                    ))}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      ))}

      <p className="text-center text-sm text-cream-200">
        {myTurn
          ? v.phase === 'draw'
            ? v.discardLocked
              ? 'Compre do monte (lixo trancado).'
              : 'Compre do monte ou pegue o lixo.'
            : v.mustUse
              ? 'Use a carta do topo do lixo (destacada) num jogo antes de descartar.'
              : 'Selecione cartas para baixar/acrescentar; termine descartando uma.'
          : v.turn
            ? `Vez de ${nameOf(room, v.turn)}`
            : ''}
        {v.canGoOut && myTurn && ' Você já pode bater!'}
      </p>

      <CardRow
        cards={v.hand}
        selected={sel}
        onCardClick={playing ? (i) => setSel(toggle(sel, i)) : undefined}
        disabled={!playing || busy}
        highlight={(c) => !!v.mustUse && c.id === v.mustUse.id}
      />
      {playing && (
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            className="btn-primary"
            disabled={busy || sel.length < 3}
            onClick={() => act({ type: 'meld', cards: sel })}
          >
            Baixar jogo ({sel.length})
          </button>
          <button
            type="button"
            className="btn-ghost"
            disabled={busy || sel.length !== 1}
            onClick={() => act({ type: 'discard', card: sel[0] })}
          >
            Descartar
          </button>
          {sel.length > 0 && (
            <button type="button" className="btn-ghost" onClick={() => setSel([])}>
              Limpar seleção
            </button>
          )}
        </div>
      )}
      {playing && sel.length > 0 && (
        <p className="text-xs text-cream-300">Para acrescentar, toque num jogo da sua equipe.</p>
      )}

      {v.lastHandSummary && (
        <details className="w-full rounded-xl bg-felt-900 p-3 text-xs text-cream-300">
          <summary className="cursor-pointer">Última mão</summary>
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
