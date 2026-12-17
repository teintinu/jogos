import type { ColorCard, ColorCardColor } from '@jogos/shared';
import { COLOR_BG, ColorCardView } from '../../../components/cards/ColorCardView';
import { SheddingBoard } from '../../../components/SheddingBoard';
import type { GameModuleProps } from '../../types';
import { COLORS, isWild } from '../logic/state';

export function GameBoard(props: GameModuleProps) {
  return (
    <SheddingBoard<ColorCard, ColorCardColor>
      game={props}
      renderCard={(card, o) => <ColorCardView card={card} {...o} />}
      isWild={isWild}
      choices={COLORS}
      choiceLabel={(c) => (
        <span className="inline-flex items-center gap-1 capitalize">
          <span className="size-3 rounded-full" style={{ background: COLOR_BG[c] }} /> {c}
        </span>
      )}
      lastCallName="Última!"
    />
  );
}
