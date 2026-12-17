import { type RankCode, RANK_NAMES, RANKS_ARMY, RANKS_LAKES, type RanksView } from '@jogos/shared';
import { useEffect, useState } from 'react';
import { ErrorText, LogList, SquareGrid, useAction, WaitingView } from '../../../components/GameKit';
import type { GameModuleProps } from '../../types';
import { RANK_ICON } from '../logic/state';

const LAKES = new Set(RANKS_LAKES);
const DIRS: [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export function GameBoard({ room, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as RanksView | null;
  const { act, busy, error } = useAction(sendAction);
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [v?.lastMove, v?.phase]);
  if (!v) return <WaitingView />;

  const flip = v.seat === 1;
  const toIdx = (r: number, c: number) => (flip ? (7 - r) * 8 + (7 - c) : r * 8 + c);
  const myTurn = v.turn === v.me;

  // destinos possíveis (cliente: só para destacar; o servidor valida)
  const targets = new Set<number>();
  if (sel !== null && myTurn) {
    const p = v.board[sel];
    if (p?.rank && p.rank !== 'B' && p.rank !== 'F') {
      for (const [dr, dc] of DIRS) {
        let r = Math.floor(sel / 8) + dr;
        let c = (sel % 8) + dc;
        while (r >= 0 && r < 8 && c >= 0 && c < 8) {
          const i = r * 8 + c;
          if (LAKES.has(i)) break;
          const q = v.board[i];
          if (q) {
            if (q.owner === 'enemy') targets.add(i);
            break;
          }
          targets.add(i);
          if (p.rank !== '2') break;
          r += dr;
          c += dc;
        }
      }
    }
  }

  if (v.phase === 'setup') {
    return <SetupPanel ready={!!v.ready[v.me]} busy={busy} error={error} act={act} />;
  }

  const click = (i: number) => {
    if (!myTurn) return;
    if (sel !== null && targets.has(i)) {
      void act({ type: 'move', from: sel, to: i });
      return;
    }
    setSel(v.board[i]?.owner === 'me' ? i : null);
  };

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <p className="text-sm text-cream-200">{myTurn ? 'Sua vez: escolha uma peça e o destino.' : v.turn ? 'Vez do oponente…' : ''}</p>
      {v.lastBattle && (
        <p className="rounded-lg bg-felt-800 px-3 py-1 text-xs text-cream-200">
          Último combate: {RANK_NAMES[v.lastBattle.attacker]} atacou {RANK_NAMES[v.lastBattle.defender]} →{' '}
          {v.lastBattle.result === 'both' ? 'ambos caíram' : v.lastBattle.result === 'attacker' ? 'atacante venceu' : 'defensor venceu'}
        </p>
      )}
      <SquareGrid
        rows={8}
        cols={8}
        maxWidth="30rem"
        onCell={(r, c) => click(toIdx(r, c))}
        disabled={(r, c) => !myTurn || busy || LAKES.has(toIdx(r, c))}
        cellClass={(r, c) => {
          const i = toIdx(r, c);
          if (LAKES.has(i)) return 'bg-sky-700';
          const last = v.lastMove && (v.lastMove.from === i || v.lastMove.to === i);
          return `${(r + c) % 2 ? 'bg-lime-800' : 'bg-lime-700'} ${sel === i ? 'ring-2 ring-inset ring-sky-400' : ''} ${
            targets.has(i) ? 'ring-2 ring-inset ring-brass-400' : ''
          } ${last ? 'brightness-125' : ''}`;
        }}
        cell={(r, c) => {
          const p = v.board[toIdx(r, c)];
          if (!p) return null;
          return (
            <span
              className={`flex size-[85%] items-center justify-center rounded-md text-sm font-bold shadow ${
                p.owner === 'me' ? 'bg-sky-200 text-sky-950' : 'bg-rose-800 text-rose-50'
              } ${p.revealed ? 'ring-1 ring-brass-400' : ''}`}
              title={p.rank ? RANK_NAMES[p.rank] : 'Desconhecida'}
            >
              {p.rank ? RANK_ICON[p.rank] : '?'}
            </span>
          );
        }}
      />
      <p className="text-xs text-cream-300">
        Perdidas: {v.captured.mine.map((r) => RANK_ICON[r]).join(' ') || '—'} · Capturadas:{' '}
        {v.captured.theirs.map((r) => RANK_ICON[r]).join(' ') || '—'}
      </p>
      <ErrorText error={error} />
      <LogList log={v.log} room={room} />
    </div>
  );
}

function shuffledLayout(): (RankCode | null)[] {
  const army = (Object.entries(RANKS_ARMY) as [RankCode, number][]).flatMap(([r, n]) => Array<RankCode>(n).fill(r));
  const all: (RankCode | null)[] = [...army, null, null, null, null];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j] ?? null, all[i] ?? null];
  }
  return all;
}

/** Posicionamento manual: toque em duas casas para trocar; confirme quando estiver pronto. */
function SetupPanel(props: {
  ready: boolean;
  busy: boolean;
  error: string | null;
  act: (a: unknown) => Promise<boolean>;
}) {
  const [layout, setLayout] = useState<(RankCode | null)[]>(shuffledLayout);
  const [pick, setPick] = useState<number | null>(null);
  if (props.ready) return <WaitingView text="Exército posicionado. Aguardando o oponente…" />;
  const tap = (i: number) => {
    if (pick === null) return setPick(i);
    const next = [...layout];
    [next[pick], next[i]] = [next[i] ?? null, next[pick] ?? null];
    setLayout(next);
    setPick(null);
  };
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <p className="text-center text-sm text-cream-200">
        Suas 3 fileiras (a de cima fica de frente para o inimigo). Toque em duas casas para trocar as peças.
      </p>
      <div className="grid w-full max-w-md grid-cols-8 gap-1 rounded-xl bg-felt-950 p-1">
        {layout.map((r, i) => (
          <button
            // biome-ignore lint/suspicious/noArrayIndexKey: casas fixas
            key={i}
            type="button"
            onClick={() => tap(i)}
            title={r ? RANK_NAMES[r] : 'vazia'}
            className={`flex aspect-square items-center justify-center rounded-md text-sm font-bold ${
              r ? 'bg-sky-200 text-sky-950' : 'bg-lime-800'
            } ${pick === i ? 'ring-2 ring-brass-400' : ''}`}
          >
            {r ? RANK_ICON[r] : ''}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className="btn-ghost" onClick={() => setLayout(shuffledLayout())}>
          Embaralhar
        </button>
        <button type="button" className="btn-ghost" disabled={props.busy} onClick={() => props.act({ type: 'random' })}>
          Formação automática
        </button>
        <button type="button" className="btn-primary" disabled={props.busy} onClick={() => props.act({ type: 'setup', layout })}>
          Confirmar exército
        </button>
      </div>
      <ErrorText error={props.error} />
    </div>
  );
}
