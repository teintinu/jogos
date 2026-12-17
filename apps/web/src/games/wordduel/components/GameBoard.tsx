import { type LetterMark, MAX_GUESSES, WORD_LEN, type WordDuelView } from '@jogos/shared';
import { type FormEvent, useState } from 'react';
import { ErrorText, nameOf, useAction, WaitingView } from '../../../components/GameKit';
import type { GameModuleProps } from '../../types';
import { KEY_ROWS, keyboardMarks } from '../logic/state';

const COLOR: Record<LetterMark, string> = {
  correct: 'bg-emerald-600 text-white',
  present: 'bg-amber-500 text-felt-950',
  absent: 'bg-zinc-600 text-cream-100',
};

export function GameBoard({ room, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as WordDuelView | null;
  const { act, busy, error } = useAction(sendAction);
  const [word, setWord] = useState('');
  if (!v) return <WaitingView />;

  const myDone = v.done[v.me] && !v.over;
  const keys = keyboardMarks(v.myGuesses);
  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (word.length !== WORD_LEN) return;
    if (await act({ type: 'guess', word })) setWord('');
  };
  const typeKey = (k: string) => {
    if (k === '⌫') setWord(word.slice(0, -1));
    else if (word.length < WORD_LEN) setWord(word + k);
  };

  const rows = Array.from({ length: MAX_GUESSES }, (_, i) => v.myGuesses[i] ?? null);
  return (
    <div className="flex w-full flex-col items-center gap-2.5">
      <p className="text-sm text-cream-300">
        Palavra {v.round} de {v.totalRounds} · Placar:{' '}
        {room.players.map((p) => `${p.name} ${v.score[p.id] ?? 0}`).join(' · ')}
      </p>
      {v.revealed.length > 0 && (
        <p className="text-xs text-cream-300">
          Palavras anteriores: {v.revealed.map((w) => w.toUpperCase()).join(', ')}
        </p>
      )}
      <div className="grid gap-1.5">
        {rows.map((g, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: linhas fixas
          <div key={i} className="flex gap-1.5">
            {Array.from({ length: WORD_LEN }, (_, j) => {
              const ch = g ? g.word[j] : i === v.myGuesses.length && !v.done[v.me] ? word[j] : '';
              const mark = g?.marks[j];
              return (
                <span
                  // biome-ignore lint/suspicious/noArrayIndexKey: colunas fixas
                  key={j}
                  className={`flex size-11 items-center justify-center rounded-md border text-xl font-bold uppercase ${
                    mark ? COLOR[mark] : 'border-felt-600 text-cream-50'
                  }`}
                >
                  {ch}
                </span>
              );
            })}
          </div>
        ))}
      </div>

      {!v.over && !v.done[v.me] && (
        <form onSubmit={submit} className="flex flex-col items-center gap-2">
          {KEY_ROWS.map((row, i) => (
            <div key={row} className="flex gap-1">
              {i === 2 && (
                <button type="button" className="rounded bg-felt-700 px-2 text-sm" onClick={() => typeKey('⌫')}>
                  ⌫
                </button>
              )}
              {row.split('').map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => typeKey(k)}
                  className={`h-10 w-7 rounded text-sm font-semibold uppercase sm:w-8 ${keys[k] ? COLOR[keys[k] as LetterMark] : 'bg-felt-700 text-cream-100'}`}
                >
                  {k}
                </button>
              ))}
              {i === 2 && (
                <button type="submit" className="rounded bg-brass-500 px-2 text-sm text-felt-950" disabled={busy}>
                  OK
                </button>
              )}
            </div>
          ))}
          <input
            value={word}
            onChange={(e) => setWord(e.target.value.toLowerCase().replace(/[^a-zà-ú]/g, '').slice(0, WORD_LEN))}
            className="input w-40 text-center uppercase tracking-widest"
            aria-label="Palpite"
            placeholder="palpite"
          />
        </form>
      )}
      {myDone && (
        <p className="text-cream-200">
          {v.solved[v.me] ? '🎉 Você acertou!' : 'Suas tentativas acabaram.'} Aguardando os outros…
        </p>
      )}
      <ErrorText error={error} />

      <div className="flex flex-wrap justify-center gap-2.5">
        {Object.entries(v.othersMarks).map(([pid, marks]) => (
          <div key={pid} className="flex flex-col items-center gap-0.5">
            <span className="text-xs text-cream-300">
              {nameOf(room, pid)} {v.solved[pid] ? '✅' : v.done[pid] ? '❌' : ''}
            </span>
            {marks.map((row, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: linhas fixas
              <div key={i} className="flex gap-0.5">
                {row.map((m, j) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: colunas fixas
                  <span key={j} className={`size-3 rounded-sm ${COLOR[m]}`} />
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
