import { type Card, isRed, SUIT_SYMBOL } from '@jogos/shared';

type Size = 'xs' | 'sm' | 'md';
const SIZES: Record<Size, string> = {
  xs: 'h-12 w-8 text-xs',
  sm: 'h-16 w-11 text-sm',
  md: 'h-24 w-16 text-lg sm:h-28 sm:w-20 sm:text-xl',
};

export function PlayingCard(props: {
  card?: Card;
  faceDown?: boolean;
  highlight?: boolean;
  selected?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  /** compatibilidade: small = 'sm' */
  small?: boolean;
  size?: Size;
}) {
  const { card, faceDown, highlight, selected, onClick, disabled } = props;
  const size = SIZES[props.size ?? (props.small ? 'sm' : 'md')];
  if (faceDown || !card) {
    return (
      <div
        className={`${size} shrink-0 rounded-lg border-2 border-cream-200/40 bg-[repeating-linear-gradient(45deg,#7f1d1d_0_6px,#991b1b_6px_12px)] shadow`}
        role="img"
        aria-label="Carta virada"
      />
    );
  }
  const joker = card.rank === 'JOKER';
  const className = `${size} flex shrink-0 flex-col justify-between rounded-lg bg-cream-50 p-1 font-bold shadow-lg transition
    ${joker ? 'text-purple-700' : isRed(card) ? 'text-red-700' : 'text-zinc-900'}
    ${highlight ? 'ring-4 ring-brass-400' : ''}
    ${selected ? '-translate-y-3 ring-4 ring-sky-400' : ''}
    ${onClick && !disabled ? 'cursor-pointer hover:-translate-y-2' : ''}
    ${onClick && disabled ? 'opacity-60' : ''}`;
  const label = joker ? 'Coringa' : `${card.rank} de ${card.suit}`;
  const face = joker ? (
    <span className="m-auto text-2xl">🃏</span>
  ) : (
    <>
      <span className="leading-none">{card.rank}</span>
      <span className="self-center text-xl leading-none">{SUIT_SYMBOL[card.suit]}</span>
      <span className="rotate-180 leading-none">{card.rank}</span>
    </>
  );
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={className}
        aria-label={label}
        aria-pressed={selected}
      >
        {face}
      </button>
    );
  }
  return (
    <div className={className} role="img" aria-label={label}>
      {face}
    </div>
  );
}

/** Mão de cartas com sobreposição; clique opcional com seleção. */
export function CardRow(props: {
  cards: Card[];
  selected?: number[];
  onCardClick?: (index: number) => void;
  disabled?: boolean | ((index: number) => boolean);
  highlight?: (card: Card, index: number) => boolean;
  size?: Size;
  overlap?: boolean;
}) {
  const dis = (i: number) =>
    typeof props.disabled === 'function' ? props.disabled(i) : !!props.disabled;
  return (
    <div className={`flex flex-wrap justify-center ${props.overlap ? '-space-x-4' : 'gap-1.5'}`}>
      {props.cards.map((c, i) => (
        <PlayingCard
          key={c.id ?? `${c.rank}-${c.suit}-${i}`}
          card={c}
          size={props.size}
          selected={props.selected?.includes(i)}
          highlight={props.highlight?.(c, i)}
          onClick={props.onCardClick ? () => props.onCardClick?.(i) : undefined}
          disabled={dis(i)}
        />
      ))}
    </div>
  );
}

/** Pilha virada com contador. */
export function DeckPile(props: { count: number; label?: string; onClick?: () => void; disabled?: boolean }) {
  const inner = (
    <>
      <PlayingCard faceDown size="sm" />
      <span className="text-xs text-cream-300">
        {props.label ?? 'Monte'} ({props.count})
      </span>
    </>
  );
  return props.onClick ? (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.disabled}
      className="flex flex-col items-center gap-1 rounded-lg p-1 transition enabled:hover:bg-felt-800 disabled:opacity-60"
    >
      {inner}
    </button>
  ) : (
    <div className="flex flex-col items-center gap-1">{inner}</div>
  );
}
