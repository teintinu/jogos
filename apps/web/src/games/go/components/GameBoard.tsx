import { SquareGrid, Stone } from '../../../components/GameKit';
import { SeatRing } from '../../../components/Seats';
import type { GameModuleProps } from '../../types';
import { usePerfectGame } from '../../usePerfectGame';
import { go, KOMI, score } from '../logic/state';

const COLORS = ['#111827', '#f8fafc'];

export function GameBoard(props: GameModuleProps) {
  const { state, mySeat, canPlay, legal, play, activeIds } = usePerfectGame(go, props);
  const n = state.n;
  const legalCells = new Set(legal.flatMap((m) => (m.type === 'place' ? [m.cell] : [])));
  const [b, w] = score(state);
  const last = state.lastMove?.type === 'place' ? state.lastMove.cell : null;
  const stars = n === 19 ? [3, 9, 15] : n === 13 ? [3, 6, 9] : [2, 4, 6];
  return (
    <SeatRing room={props.room} me={props.me} active={activeIds}>
      <p className="text-center text-sm text-cream-300">
        Você: {mySeat === 0 ? 'pretas' : 'brancas'} · Área agora: pretas {b} × {w} brancas (komi{' '}
        {KOMI}) · Capturas {state.captures[0]} / {state.captures[1]}
        {state.lastMove?.type === 'pass' && ' · o último jogador passou'}
      </p>
      <SquareGrid
        rows={n}
        cols={n}
        maxWidth={n > 13 ? '40rem' : '32rem'}
        onCell={(r, c) => play({ type: 'place', cell: r * n + c })}
        cellClass={(r, c) =>
          `bg-amber-300 relative ${canPlay && legalCells.has(r * n + c) ? 'cursor-pointer hover:bg-amber-200' : ''}`
        }
        cell={(r, c) => {
          const i = r * n + c;
          const v = state.board[i];
          if (v === null || v === undefined)
            return stars.includes(r) && stars.includes(c) ? (
              <span className="size-1.5 rounded-full bg-amber-900" />
            ) : null;
          return <Stone color={COLORS[v] ?? '#000'} ring={i === last} />;
        }}
      />
      <button type="button" className="btn-ghost" onClick={() => play({ type: 'pass' })}>
        Passar a vez
      </button>
    </SeatRing>
  );
}
