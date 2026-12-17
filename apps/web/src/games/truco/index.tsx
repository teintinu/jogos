import { GameLayout } from '../../components/GameLayout';
import type { GameModuleProps } from '../types';
import { GameBoard } from './components/GameBoard';
import { HelpRules } from './components/HelpRules';

export default function TrucoModule(props: GameModuleProps) {
  return (
    <GameLayout title="Truco Paulista" help={<HelpRules />}>
      <GameBoard {...props} />
    </GameLayout>
  );
}
