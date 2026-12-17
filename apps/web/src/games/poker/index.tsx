import { GameLayout } from '../../components/GameLayout';
import type { GameModuleProps } from '../types';
import { GameBoard } from './components/GameBoard';
import { HelpRules } from './components/HelpRules';

export default function PokerModule(props: GameModuleProps) {
  return (
    <GameLayout title="Poker" help={<HelpRules />}>
      <GameBoard {...props} />
    </GameLayout>
  );
}
