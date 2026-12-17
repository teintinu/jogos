import { GameLayout } from '../../components/GameLayout';
import type { GameModuleProps } from '../types';
import { GameBoard } from './components/GameBoard';
import { HelpRules } from './components/HelpRules';

export default function ChessModule(props: GameModuleProps) {
  return (
    <GameLayout title="Xadrez" help={<HelpRules />}>
      <GameBoard {...props} />
    </GameLayout>
  );
}
