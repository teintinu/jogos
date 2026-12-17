import { SquareGrid, Stone } from '../../../components/GameKit';
import { SeatRing } from '../../../components/Seats';
import type { GameModuleProps } from '../../types';
import { usePerfectGame } from '../../usePerfectGame';
import { connect4, dropRow } from '../logic/state';

const COLORS = ['#dc2626', '#facc15'];

export function GameBoard(props: GameModuleProps) {
  const { state, mySeat, canPlay, play, activeIds } = usePerfectGame(connect4, props);
  return (
    <SeatRing room={props.room} me={props.me} active={activeIds}>
      <p className="text-sm text-cream-300">
        Suas fichas: <Dot color={COLORS[mySeat] ?? '#fff'} />
      </p>
      <SquareGrid
        rows={state.rows}
        cols={state.cols}
        maxWidth="30rem"
        onCell={(_r, c) => play({ col: c })}
        label={(_r, c) => `Coluna ${c + 1}`}
        cellClass={(_r, c) =>
          `bg-sky-900 ${canPlay && dropRow(state, c) >= 0 ? 'hover:bg-sky-800 cursor-pointer' : ''}`
        }
        cell={(r, c) => {
          const v = state.board[r * state.cols + c];
          const inLine = state.line?.includes(r * state.cols + c);
          return v === null || v === undefined ? (
            <span className="block size-[78%] rounded-full bg-felt-950/80" />
          ) : (
            <Stone color={COLORS[v] ?? '#fff'} ring={inLine} />
          );
        }}
      />
    </SeatRing>
  );
}

function Dot({ color }: { color: string }) {
  return (
    <span className="inline-block size-3 rounded-full align-middle" style={{ background: color }} />
  );
}
