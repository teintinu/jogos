import { SquareGrid, Stone } from '../../../components/GameKit';
import { SeatRing } from '../../../components/Seats';
import type { GameModuleProps } from '../../types';
import { usePerfectGame } from '../../usePerfectGame';
import { gomoku, SIZE } from '../logic/state';

const COLORS = ['#111827', '#f8fafc'];

export function GameBoard(props: GameModuleProps) {
  const { state, mySeat, canPlay, play, activeIds } = usePerfectGame(gomoku, props);
  return (
    <SeatRing room={props.room} me={props.me} active={activeIds}>
      <p className="text-sm text-cream-300">
        Você joga com as {mySeat === 0 ? 'pretas' : 'brancas'}.
      </p>
      <SquareGrid
        rows={SIZE}
        cols={SIZE}
        maxWidth="36rem"
        onCell={(r, c) => play({ cell: r * SIZE + c })}
        cellClass={(r, c) =>
          `bg-amber-200/90 ${canPlay && state.board[r * SIZE + c] === null ? 'cursor-pointer hover:bg-amber-100' : ''}`
        }
        cell={(r, c) => {
          const v = state.board[r * SIZE + c];
          return v === null || v === undefined ? null : (
            <Stone color={COLORS[v] ?? '#000'} ring={state.line?.includes(r * SIZE + c)} />
          );
        }}
      />
    </SeatRing>
  );
}
