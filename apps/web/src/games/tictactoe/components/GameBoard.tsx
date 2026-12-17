import { useMemo } from 'react';
import { activeSeat, SeatRing } from '../../../components/Seats';
import { warnMove } from '../../../lib/toast';
import type { GameModuleProps } from '../../types';
import { applyMove, isOver, markOf, outcomeAfter, replay } from '../logic/state';

export function GameBoard({ room, me, moves, isMyTurn, submitMove }: GameModuleProps) {
  const state = useMemo(() => replay(moves), [moves]);
  const myIndex = room.players.findIndex((p) => p.id === me.id);
  const myMark = markOf(myIndex);
  const canPlay = isMyTurn && state.turn === myMark && !isOver(state);

  const play = (cell: number) => {
    if (isOver(state)) return warnMove('A partida já terminou');
    if (!canPlay) return warnMove('Não é a sua vez — aguarde o oponente');
    if (state.board[cell]) return warnMove('Casa ocupada');
    const next = applyMove(state, { cell });
    submitMove(
      { cell },
      outcomeAfter(
        next,
        room.players.map((p) => p.id),
        room.variant,
      ),
    );
  };

  return (
    <SeatRing
      room={room}
      me={me}
      active={activeSeat(room, isOver(state) ? -1 : state.turn === 'X' ? 0 : 1)}
    >
      <p className="text-sm text-cream-300">
        Você joga com <strong className="text-cream-100">{myMark}</strong>
        {room.variant === 'misere' && ' · variante Misère (alinhar três perde)'}
      </p>
      <div className="grid grid-cols-3 gap-2 rounded-2xl bg-felt-950 p-2 shadow-inner">
        {state.board.map((cell, i) => {
          const inLine = state.line?.includes(i);
          return (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: casas fixas do tabuleiro
              key={i}
              type="button"
              aria-label={`Casa ${i + 1}${cell ? `: ${cell}` : ''}`}
              onClick={() => play(i)}
              className={`flex size-20 items-center justify-center rounded-xl text-4xl font-bold transition sm:size-24
                ${inLine ? 'bg-brass-500/30' : 'bg-felt-800'}
                ${canPlay && !cell ? 'cursor-pointer hover:bg-felt-700' : 'cursor-default'}
                ${cell === 'X' ? 'text-cream-100' : 'text-clay-400'}`}
            >
              {cell}
            </button>
          );
        })}
      </div>
    </SeatRing>
  );
}
