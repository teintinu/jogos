import { GameLayout } from '../../components/GameLayout';
import type { GameModuleProps } from '../types';
import { GameBoard } from './components/GameBoard';
import { HelpRules } from './components/HelpRules';

export default function TicTacToeModule(props: GameModuleProps) {
  return (
    <GameLayout title="Jogo da Velha" help={<HelpRules />}>
      <GameBoard {...props} />
    </GameLayout>
  );
}
