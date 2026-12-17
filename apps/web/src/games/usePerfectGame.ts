import { useCallback, useMemo } from 'react';
import { warnMove } from '../lib/toast';
import { outcomeFor, type PerfectGame, replayGame } from './perfect';
import type { GameModuleProps } from './types';

/** Hook padrão para tabuleiros de informação perfeita: replay + jogar. */
export function usePerfectGame<S, M>(game: PerfectGame<S, M>, props: GameModuleProps) {
  const { room, me, moves, isMyTurn, submitMove } = props;
  const state = useMemo(() => replayGame(game, moves, room.variant), [game, moves, room.variant]);
  const mySeat = room.players.findIndex((p) => p.id === me.id);
  const result = game.result(state, room.variant);
  const canPlay = isMyTurn && !result && game.toMove(state) === mySeat;
  const legal = useMemo(
    () => (canPlay ? game.legalMoves(state, room.variant) : []),
    [canPlay, game, state, room.variant],
  );

  /** Por que não posso jogar agora (ou null se posso). */
  const blockedReason = canPlay
    ? null
    : result || room.status === 'finished'
      ? 'A partida já terminou'
      : room.status === 'waiting'
        ? 'Aguardando os outros jogadores'
        : 'Não é a sua vez — aguarde o oponente';
  /** Assento de quem joga agora (-1 quando a partida terminou). */
  const turnSeat = result || room.status === 'finished' ? -1 : game.toMove(state);
  /** Id de quem joga agora (para o destaque da mesa). */
  const activeIds = turnSeat >= 0 && room.players[turnSeat] ? [room.players[turnSeat].id] : [];
  /** Avisa (toast) que a jogada não é permitida. */
  const reject = useCallback((reason: string) => warnMove(reason), []);
  /** Use no início do clique: avisa e devolve false se não for a minha vez. */
  const ensureTurn = useCallback(() => {
    if (blockedReason) warnMove(blockedReason);
    return !blockedReason;
  }, [blockedReason]);

  const play = useCallback(
    (move: M) => {
      if (blockedReason) {
        warnMove(blockedReason);
        return false;
      }
      let next: S;
      try {
        next = game.apply(state, move, room.variant);
      } catch (err) {
        warnMove(err instanceof Error && err.message ? err.message : 'Jogada não permitida');
        return false;
      }
      submitMove(
        move,
        outcomeFor(
          game,
          next,
          room.players.map((p) => p.id),
          room.variant,
        ),
      );
      return true;
    },
    [blockedReason, game, state, room, submitMove],
  );

  return { state, mySeat, canPlay, legal, play, result, reject, ensureTurn, turnSeat, activeIds };
}
