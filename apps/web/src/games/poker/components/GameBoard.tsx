import type { GameModuleProps } from '../../types';

export function GameBoard(_props: GameModuleProps) {
  return (
    <div className="rounded-2xl border border-dashed border-felt-600 p-8 text-center text-cream-300">
      ♠️ Poker em desenvolvimento — o engine com cartas ocultas deve ficar no servidor.
    </div>
  );
}
