import type { StopView } from '@jogos/shared';
import { useEffect, useState } from 'react';
import { ErrorText, nameOf, useAction, WaitingView } from '../../../components/GameKit';
import type { GameModuleProps } from '../../types';
import { startsWith } from '../logic/state';

export function GameBoard({ room, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as StopView | null;
  const { act, busy, error } = useAction(sendAction);
  const [answers, setAnswers] = useState<string[]>([]);
  const [flags, setFlags] = useState<Set<string>>(new Set());
  const round = v?.round;
  useEffect(() => {
    setAnswers([]);
    setFlags(new Set());
  }, [round]);
  if (!v) return <WaitingView />;

  const waitingFor = room.players
    .filter((p) => (v.phase === 'answering' ? !v.submitted[p.id] : !v.reviewed[p.id]))
    .map((p) => p.name);

  return (
    <div className="flex w-full flex-col items-center gap-2.5">
      <div className="flex items-center gap-2.5">
        <span className="flex size-16 items-center justify-center rounded-2xl bg-brass-500 font-display text-4xl text-felt-950">
          {v.letter}
        </span>
        <span className="text-sm text-cream-300">
          Rodada {v.round}/{v.totalRounds}
          <br />
          {room.players.map((p) => `${p.name}: ${v.score[p.id] ?? 0}`).join(' · ')}
        </span>
      </div>

      {v.phase === 'answering' && !v.myAnswers && (
        <form
          className="grid w-full max-w-md gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void act({ type: 'submit', answers: v.categories.map((_, i) => answers[i] ?? '') });
          }}
        >
          {v.categories.map((c, i) => {
            const val = answers[i] ?? '';
            const bad = val && !startsWith(val, v.letter);
            return (
              <label key={c} className="grid gap-0.5 text-sm">
                <span className="text-cream-300">{c}</span>
                <input
                  value={val}
                  maxLength={40}
                  onChange={(e) => {
                    const next = [...answers];
                    next[i] = e.target.value;
                    setAnswers(next);
                  }}
                  className={`input py-1.5 ${bad ? 'border-clay-400' : ''}`}
                  placeholder={`${v.letter}…`}
                />
              </label>
            );
          })}
          <button type="submit" className="btn-primary mt-2 text-lg" disabled={busy}>
            ✋ STOP!
          </button>
        </form>
      )}

      {v.phase === 'answering' && v.myAnswers && (
        <WaitingView text={`Respostas enviadas. Aguardando: ${waitingFor.join(', ')}`} />
      )}

      {v.phase === 'review' && v.answers && (
        <div className="w-full space-y-3">
          <p className="text-center text-sm text-cream-300">
            {v.reviewed[v.me]
              ? `Aguardando revisão de: ${waitingFor.join(', ')}`
              : 'Marque as respostas dos outros que você considera inválidas e confirme.'}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-cream-300">
                  <th className="p-1">Categoria</th>
                  {room.players.map((p) => (
                    <th key={p.id} className="p-1">
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {v.categories.map((c, ci) => (
                  <tr key={c} className="border-t border-felt-700">
                    <td className="p-1 text-cream-300">{c}</td>
                    {room.players.map((p) => {
                      const ans = v.answers?.[p.id]?.[ci] ?? '';
                      const key = `${p.id}:${ci}`;
                      const mine = p.id === v.me;
                      const flagged = flags.has(key);
                      return (
                        <td key={p.id} className="p-1">
                          {ans ? (
                            <button
                              type="button"
                              disabled={mine || v.reviewed[v.me]}
                              onClick={() => {
                                const n = new Set(flags);
                                if (flagged) n.delete(key);
                                else n.add(key);
                                setFlags(n);
                              }}
                              className={`rounded px-1.5 py-0.5 text-left ${flagged ? 'bg-clay-600/40 line-through' : 'bg-felt-800'} ${startsWith(ans, v.letter) ? '' : 'text-clay-400'}`}
                            >
                              {ans}
                            </button>
                          ) : (
                            <span className="text-cream-300/40">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!v.reviewed[v.me] && (
            <div className="text-center">
              <button
                type="button"
                className="btn-primary"
                disabled={busy}
                onClick={() =>
                  act({
                    type: 'review',
                    invalid: [...flags].map((k) => {
                      const [player, cat] = k.split(':');
                      return { player, category: Number(cat) };
                    }),
                  })
                }
              >
                Confirmar revisão
              </button>
            </div>
          )}
        </div>
      )}

      {v.lastRound && (
        <details className="w-full rounded-xl bg-felt-900 p-3 text-sm" open={v.phase === 'over'}>
          <summary className="cursor-pointer text-cream-200">Resultado da rodada da letra {v.lastRound.letter}</summary>
          <ul className="mt-2 space-y-1">
            {room.players.map((p) => (
              <li key={p.id}>
                <strong>{nameOf(room, p.id)}</strong>: +
                {(v.lastRound?.points[p.id] ?? []).reduce((a, b) => a + b, 0)} —{' '}
                <span className="text-cream-300">
                  {(v.lastRound?.answers[p.id] ?? [])
                    .map((a, i) => `${a || '—'} (${v.lastRound?.points[p.id]?.[i] ?? 0})`)
                    .join(', ')}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <ErrorText error={error} />
    </div>
  );
}
