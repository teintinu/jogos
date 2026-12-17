import type { RpsChoice, RpsView } from '@jogos/shared';
import { ErrorText, nameOf, useAction, WaitingView } from '../../../components/GameKit';
import type { GameModuleProps } from '../../types';

export const ICON: Record<RpsChoice, string> = {
  pedra: '✊',
  papel: '✋',
  tesoura: '✌️',
  lagarto: '🦎',
  spock: '🖖',
};

export function GameBoard({ room, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as RpsView | null;
  const { act, busy, error } = useAction(sendAction);
  if (!v) return <WaitingView />;
  const opp = room.players.find((p) => p.id !== v.me)?.id ?? '';
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <p className="text-cream-200">
        {nameOf(room, v.me)} <strong className="text-brass-400">{v.score[v.me] ?? 0}</strong> ×{' '}
        <strong className="text-brass-400">{v.score[opp] ?? 0}</strong> {nameOf(room, opp)}
        <span className="block text-center text-xs text-cream-300">vence quem fizer {v.target}</span>
      </p>
      {!v.winnerId && (
        <>
          <p className="text-sm text-cream-300">
            {v.myChoice
              ? `Você escolheu ${ICON[v.myChoice]} — ${v.chosen[opp] ? 'revelando…' : 'aguardando o oponente'}`
              : v.chosen[opp]
                ? 'O oponente já escolheu (em segredo). Sua vez!'
                : 'Escolha em segredo:'}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {v.options.map((o) => (
              <button
                key={o}
                type="button"
                disabled={busy || !!v.myChoice}
                onClick={() => act({ type: 'choose', choice: o })}
                className="flex w-20 flex-col items-center rounded-2xl border border-felt-600 bg-felt-800 p-3 text-4xl transition enabled:hover:-translate-y-1 enabled:hover:border-brass-500 disabled:opacity-50"
              >
                {ICON[o]}
                <span className="mt-1 text-xs capitalize text-cream-200">{o}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <ErrorText error={error} />
      <ol className="w-full max-w-sm space-y-1 text-sm">
        {v.rounds
          .slice()
          .reverse()
          .map((r, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: histórico append-only
            <li key={i} className="flex justify-between rounded-lg bg-felt-900 px-3 py-1">
              <span>
                {ICON[r.choices[v.me] as RpsChoice]} × {ICON[r.choices[opp] as RpsChoice]}
              </span>
              <span className="text-cream-300">
                {r.winner ? (r.winner === v.me ? 'você' : nameOf(room, r.winner)) : 'empate'}
              </span>
            </li>
          ))}
      </ol>
    </div>
  );
}
