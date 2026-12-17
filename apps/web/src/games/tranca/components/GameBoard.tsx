import { RummyBoard } from '../../../components/RummyBoard';
import type { GameModuleProps } from '../../types';

export function GameBoard(props: GameModuleProps) {
  return <RummyBoard game={props} tranca />;
}
