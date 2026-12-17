import { SIMON_COLORS, type SimonColor, type SimonProgress, type SimonView } from '@jogos/shared';
import { useEffect, useRef, useState } from 'react';
import { ErrorText, useAction, WaitingView } from '../../../components/GameKit';
import { warnMove } from '../../../lib/toast';
import type { GameModuleProps } from '../../types';
import { simonStatus } from '../logic/state';

const COLOR_CLASS: Record<SimonColor, string> = {
  red: 'bg-rose-500',
  green: 'bg-emerald-500',
  blue: 'bg-sky-500',
  yellow: 'bg-amber-400',
};

const COLOR_LABEL: Record<SimonColor, string> = {
  red: 'Vermelho',
  green: 'Verde',
  blue: 'Azul',
  yellow: 'Amarelo',
};

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function SimonPad(props: {
  interactive: boolean;
  busy: boolean;
  lit: SimonColor | null;
  progress: SimonProgress | undefined;
  onPress: (color: SimonColor) => void;
}) {
  const { interactive, busy, lit, progress, onPress } = props;
  const input = progress?.input ?? [];
  return (
    <div className="mx-auto grid w-full max-w-[16rem] grid-cols-2 gap-2">
      {SIMON_COLORS.map((color) => {
        const isLit = lit === color;
        const entered = input.includes(color);
        return (
          <button
            key={color}
            type="button"
            disabled={!interactive || busy}
            aria-label={COLOR_LABEL[color]}
            className={`grid aspect-square place-items-center rounded-2xl text-xs font-semibold text-felt-950 transition ${
              COLOR_CLASS[color]
            } ${isLit ? 'scale-105 brightness-150 ring-4 ring-cream-50' : ''} ${
              interactive ? 'enabled:hover:brightness-125' : ''
            } ${entered ? 'outline outline-2 outline-offset-2 outline-brass-400' : ''} disabled:opacity-80`}
            onClick={() => onPress(color)}
          >
            {COLOR_LABEL[color]}
          </button>
        );
      })}
    </div>
  );
}

export function GameBoard({ room, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as SimonView | null;
  const { act, busy, error } = useAction(sendAction);
  const [lit, setLit] = useState<SimonColor | null>(null);
  const [playing, setPlaying] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const tokenRef = useRef(0);
  const viewRef = useRef<SimonView | null>(v);
  viewRef.current = v;
  const myProgress = v?.progress[v.me];
  const myRound = myProgress?.round ?? 0;
  const myMistakes = myProgress?.mistakes ?? 0;
  const myFinished = myProgress?.finished ?? false;

  // biome-ignore lint/correctness/useExhaustiveDependencies: erro e "Repetir" reiniciam a exibição
  useEffect(() => {
    const current = viewRef.current;
    if (!current || myFinished) {
      tokenRef.current++;
      setPlaying(false);
      setLit(null);
      return;
    }
    const token = ++tokenRef.current;
    let cancelled = false;
    const sequence = current.puzzle.sequence.slice(0, myRound + 1);
    void (async () => {
      setPlaying(true);
      setLit(null);
      await sleep(220);
      for (const color of sequence) {
        if (cancelled || tokenRef.current !== token) return;
        setLit(color);
        await sleep(480);
        if (cancelled || tokenRef.current !== token) return;
        setLit(null);
        await sleep(160);
      }
      if (!cancelled && tokenRef.current === token) setPlaying(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [myRound, myMistakes, myFinished, replayKey]);

  useEffect(() => {
    if (myMistakes > 0) warnMove('Cor errada! A sequência vai ser mostrada de novo');
  }, [myMistakes]);

  if (!v) return <WaitingView />;
  const order = [v.me, ...v.players.filter((p) => p !== v.me)];
  const solo = order.length === 1;
  const total = v.puzzle.totalRounds;

  const press = (color: SimonColor) => {
    if (room.status !== 'active' || v.winnerId || myFinished || playing) return;
    void act({ type: 'press', color });
  };

  return (
    <div className="w-full space-y-2">
      {!solo && (
        <p className="text-center text-xs text-cream-300">
          A mesma sequência para os dois. Cada um repete no seu ritmo — quem completar primeiro
          vence!
        </p>
      )}
      <div className={solo ? 'mx-auto w-full max-w-[22rem]' : 'grid gap-2 md:grid-cols-2'}>
        {order.map((playerId) => {
          const p = room.players.find((x) => x.id === playerId);
          const prog = v.progress[playerId];
          const isMe = playerId === v.me;
          const interactive =
            isMe && room.status === 'active' && !v.winnerId && !prog?.finished && !playing;
          return (
            <section
              key={playerId}
              className={`flex min-w-0 flex-col gap-2 rounded-2xl border p-2 ${
                isMe ? 'border-brass-500/70 bg-felt-900' : 'border-felt-700 bg-felt-900/70'
              }`}
              aria-label={`Cores de ${p?.name ?? '?'}`}
            >
              <header className="flex items-baseline justify-between gap-2 px-0.5">
                <span
                  className={`truncate text-sm font-semibold ${isMe ? 'text-cream-50' : 'text-cream-200'}`}
                >
                  {p?.name ?? '?'}
                  {isMe && <span className="font-normal text-cream-300"> (você)</span>}
                  {v.winnerId === playerId && (
                    <span className="ml-1" role="img" aria-label="venceu">
                      🏆
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-xs text-cream-300">
                  {isMe
                    ? simonStatus(
                        prog?.round ?? 0,
                        prog?.input.length ?? 0,
                        total,
                        prog?.finished ?? false,
                        playing,
                      )
                    : `rodada ${Math.min((prog?.round ?? 0) + 1, total)}/${total} · ${prog?.input.length ?? 0}/${(prog?.round ?? 0) + 1} cor(es)`}
                </span>
              </header>
              <SimonPad
                interactive={interactive}
                busy={busy}
                lit={isMe ? lit : null}
                progress={prog}
                onPress={press}
              />
              {isMe && !prog?.finished && (
                <button
                  type="button"
                  className="mx-auto rounded-lg bg-felt-800 px-2.5 py-1 text-xs text-cream-100 hover:bg-felt-700"
                  disabled={playing || busy}
                  onClick={() => setReplayKey((k) => k + 1)}
                >
                  Repetir sequência
                </button>
              )}
            </section>
          );
        })}
      </div>
      <ErrorText error={error} />
    </div>
  );
}
