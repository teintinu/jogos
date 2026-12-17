import { SquareGrid, Stone } from '../../../components/GameKit';
import { SeatRing } from '../../../components/Seats';
import type { GameModuleProps } from '../../types';
import { usePerfectGame } from '../../usePerfectGame';
import { count, N, reversi } from '../logic/state';

const COLORS = ['#111827', '#f8fafc'];

export function GameBoard(props: GameModuleProps) {
  const { state, mySeat, canPlay, legal, play, activeIds } = usePerfectGame(reversi, props);
  const legalCells = new Set(legal.map((m) => m.cell));
  const [a, b] = count(state.board);
  return (
    <SeatRing room={props.room} me={props.me} active={activeIds}>
      <p className="text-sm text-cream-300">
        Você: {mySeat === 0 ? 'pretas' : 'brancas'} · Pretas <strong>{a}</strong> ×{' '}
        <strong>{b}</strong> Brancas
        {state.passed && ' · o oponente não tinha jogada e passou'}
      </p>
      <SquareGrid
        rows={N}
        cols={N}
        maxWidth="30rem"
        onCell={(r, c) => play({ cell: r * N + c })}
        cellClass={(r, c) =>
          `bg-emerald-800 ${canPlay && legalCells.has(r * N + c) ? 'cursor-pointer hover:bg-emerald-700' : ''}`
        }
        cell={(r, c) => {
          const v = state.board[r * N + c];
          if (v === null || v === undefined)
            return legalCells.has(r * N + c) ? (
              <span className="size-2 rounded-full bg-cream-200/50" />
            ) : null;
          return <Stone color={COLORS[v] ?? '#000'} />;
        }}
      />
    </SeatRing>
  );
}
