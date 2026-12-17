import { SeatRing } from '../../../components/Seats';
import type { GameModuleProps } from '../../types';
import { usePerfectGame } from '../../usePerfectGame';
import { dots, hIndex, vIndex } from '../logic/state';

const COLORS = ['#38bdf8', '#fb7185'];

export function GameBoard(props: GameModuleProps) {
  const { state, canPlay, play, activeIds } = usePerfectGame(dots, props);
  const { n } = state;
  const scoreOf = (id: string) =>
    state.score[props.room.players.findIndex((p) => p.id === id) as 0 | 1] ?? 0;
  const size = 2 * n + 1;
  const cells = [];
  for (let gr = 0; gr < size; gr++) {
    for (let gc = 0; gc < size; gc++) {
      const key = `${gr}-${gc}`;
      const evenR = gr % 2 === 0;
      const evenC = gc % 2 === 0;
      if (evenR && evenC) {
        cells.push(<span key={key} className="m-auto size-2.5 rounded-full bg-cream-100" />);
      } else if (evenR || evenC) {
        const line = evenR ? hIndex(n, gr / 2, (gc - 1) / 2) : vIndex(n, (gr - 1) / 2, gc / 2);
        const owner = state.lines[line];
        const free = owner === null || owner === undefined;
        cells.push(
          <button
            key={key}
            type="button"
            aria-label={`Linha ${line}`}
            onClick={() => play({ line })}
            className={`m-auto rounded-full transition ${evenR ? 'h-1.5 w-full' : 'h-full w-1.5'} ${
              free ? (canPlay ? 'bg-felt-700 hover:bg-brass-400' : 'bg-felt-800') : ''
            }`}
            style={free ? undefined : { background: COLORS[owner] }}
          />,
        );
      } else {
        const owner = state.boxes[((gr - 1) / 2) * n + (gc - 1) / 2];
        cells.push(
          <span
            key={key}
            className="m-0.5 rounded"
            style={{
              background:
                owner === null || owner === undefined ? 'transparent' : `${COLORS[owner]}55`,
            }}
          />,
        );
      }
    }
  }
  const tmpl = Array.from({ length: size }, (_, i) => (i % 2 === 0 ? '12px' : '1fr')).join(' ');
  return (
    <SeatRing
      room={props.room}
      me={props.me}
      active={activeIds}
      extra={(id) => `${scoreOf(id)} pontos`}
    >
      <div
        className="grid aspect-square w-full max-w-md rounded-xl bg-felt-950 p-3"
        style={{ gridTemplateColumns: tmpl, gridTemplateRows: tmpl }}
      >
        {cells}
      </div>
    </SeatRing>
  );
}
