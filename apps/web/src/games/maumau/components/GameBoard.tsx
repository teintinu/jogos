import type { Card, Suit } from '@jogos/shared';
import { PlayingCard } from '../../../components/cards/PlayingCard';
import { SheddingBoard } from '../../../components/SheddingBoard';
import type { GameModuleProps } from '../../types';
import { isWild, SUITS, suitLabel } from '../logic/state';

export function GameBoard(props: GameModuleProps) {
  return (
    <SheddingBoard<Card, Suit>
      game={props}
      renderCard={(card, o) => (
        <PlayingCard card={card} onClick={o.onClick} disabled={o.disabled} size={o.small ? 'sm' : 'md'} />
      )}
      isWild={isWild}
      choices={SUITS}
      choiceLabel={suitLabel}
      lastCallName="Mau!"
    />
  );
}
