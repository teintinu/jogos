import { WEREWOLF_ROLE_NAME, type WerewolfView } from '@jogos/shared';
import { ErrorText, LogList, nameOf, useAction, WaitingView } from '../../../components/GameKit';
import type { GameModuleProps } from '../../types';
import { NIGHT_PROMPT } from '../logic/state';

export function GameBoard({ room, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as WerewolfView | null;
  const { act, busy, error } = useAction(sendAction);
  if (!v) return <WaitingView />;

  const alive = v.alive.includes(v.me);
  const isNight = v.phase === 'night';
  const nightPrompt = NIGHT_PROMPT[v.myRole];
  const canNight = isNight && alive && !!nightPrompt && !v.acted;
  const canVote = v.phase === 'day' && alive && !v.acted;
  const targets = v.alive.filter((p) => {
    if (v.myRole === 'lobisomem' && isNight) return !v.pack.includes(p);
    if (v.myRole === 'vidente' && isNight) return p !== v.me;
    if (!isNight) return p !== v.me;
    return true;
  });

  return (
    <div className={`flex w-full flex-col items-center gap-2.5 rounded-2xl p-3 ${isNight ? 'bg-indigo-950/60' : 'bg-amber-900/20'}`}>
      <div className="text-center">
        <p className="text-3xl">{v.phase === 'over' ? '🏁' : isNight ? '🌙' : '☀️'}</p>
        <p className="font-display text-lg text-cream-50">
          {v.phase === 'over' ? 'Fim de jogo' : `${isNight ? 'Noite' : 'Dia'} ${v.day}`}
        </p>
        <p className="text-sm text-cream-200">
          Você é <strong>{WEREWOLF_ROLE_NAME[v.myRole]}</strong>
          {!alive && ' — eliminado(a) 💀'}
        </p>
        {v.pack.length > 1 && (
          <p className="text-xs text-rose-300">Matilha: {v.pack.map((p) => nameOf(room, p)).join(', ')}</p>
        )}
      </div>

      {v.lastNight && v.phase !== 'over' && !isNight && (
        <p className="text-sm text-cream-200">
          {v.lastNight.killed ? `${nameOf(room, v.lastNight.killed)} foi atacado(a) esta noite.` : v.lastNight.saved ? 'O médico salvou alguém esta noite!' : 'Ninguém morreu esta noite.'}
        </p>
      )}

      {(canNight || canVote) && (
        <div className="w-full max-w-md">
          <p className="mb-2 text-center text-sm text-brass-400">
            {canNight ? nightPrompt : 'Debatam no chat e votem em quem linchar.'}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {targets.map((p) => (
              <button
                key={p}
                type="button"
                disabled={busy}
                className="btn-ghost border border-felt-600"
                onClick={() => act(canNight ? { type: 'night', target: p } : { type: 'vote', target: p })}
              >
                {nameOf(room, p)}
                {v.packVotes[p] && ' 🐺'}
              </button>
            ))}
            {canVote && (
              <button type="button" disabled={busy} className="btn-ghost border border-felt-600" onClick={() => act({ type: 'vote', target: null })}>
                Ninguém
              </button>
            )}
          </div>
        </div>
      )}
      {alive && v.acted && v.phase !== 'over' && <WaitingView text="Aguardando os outros…" />}
      {isNight && alive && !nightPrompt && <WaitingView text="Você dorme… 💤" />}

      {v.myRole === 'lobisomem' && isNight && Object.keys(v.packVotes).length > 0 && (
        <p className="text-xs text-rose-300">
          Votos da matilha:{' '}
          {Object.entries(v.packVotes)
            .map(([w, t]) => `${nameOf(room, w)} → ${nameOf(room, t)}`)
            .join(' · ')}
        </p>
      )}

      {v.seerResults.length > 0 && (
        <ul className="text-sm text-cream-200">
          {v.seerResults.map((r) => (
            <li key={r.target}>
              🔮 {nameOf(room, r.target)} {r.wolf ? 'É lobisomem!' : 'não é lobisomem.'}
            </li>
          ))}
        </ul>
      )}

      {v.phase === 'day' && (
        <p className="text-xs text-cream-300">
          Já votaram: {v.alive.filter((p) => v.voted[p]).map((p) => nameOf(room, p)).join(', ') || 'ninguém'}
        </p>
      )}
      {v.lastDay && (
        <details className="w-full text-xs text-cream-300">
          <summary className="cursor-pointer">Votação do último dia</summary>
          <ul className="mt-1">
            {Object.entries(v.lastDay.votes).map(([voter, t]) => (
              <li key={voter}>
                {nameOf(room, voter)} → {t ? nameOf(room, t) : 'ninguém'}
              </li>
            ))}
          </ul>
        </details>
      )}

      <ul className="flex flex-wrap justify-center gap-2 text-xs">
        {room.players.map((p) => {
          const dead = !v.alive.includes(p.id);
          const role = v.revealed[p.id];
          return (
            <li key={p.id} className={`rounded-full px-2 py-1 ${dead ? 'bg-zinc-800 text-zinc-400 line-through' : 'bg-felt-800 text-cream-100'}`}>
              {p.name}
              {role && ` (${WEREWOLF_ROLE_NAME[role]})`}
            </li>
          );
        })}
      </ul>
      {v.winner && (
        <p className="font-display text-xl text-brass-400">{v.winner === 'aldeia' ? 'A aldeia venceu! 🎉' : 'Os lobisomens venceram! 🐺'}</p>
      )}
      <ErrorText error={error} />
      <LogList log={v.log} room={room} />
    </div>
  );
}
