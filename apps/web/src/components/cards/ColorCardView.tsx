import type { ColorCard, ColorCardColor } from '@jogos/shared';

export const COLOR_BG: Record<ColorCardColor, string> = {
  vermelho: '#dc2626',
  amarelo: '#eab308',
  verde: '#16a34a',
  azul: '#2563eb',
};

const SYMBOL: Partial<Record<ColorCard['value'], string>> = {
  pula: '⦸',
  inverte: '⇄',
  coringa: '★',
};

export function ColorCardView(props: {
  card: ColorCard;
  onClick?: () => void;
  disabled?: boolean;
  small?: boolean;
  /** cor escolhida para um coringa já jogado */
  chosen?: ColorCardColor;
}) {
  const { card } = props;
  const bg = card.color
    ? COLOR_BG[card.color]
    : props.chosen
      ? `conic-gradient(${COLOR_BG[props.chosen]} 0 100%)`
      : 'conic-gradient(#dc2626 0 25%, #eab308 0 50%, #16a34a 0 75%, #2563eb 0)';
  const size = props.small ? 'h-16 w-11 text-lg' : 'h-24 w-16 text-2xl sm:h-28 sm:w-20';
  const label = SYMBOL[card.value] ?? card.value;
  const content = (
    <span className="flex size-[70%] items-center justify-center rounded-full bg-white/90 font-black text-zinc-900">
      {label}
    </span>
  );
  const cls = `${size} flex shrink-0 items-center justify-center rounded-xl border-4 border-white shadow-lg transition ${
    props.onClick && !props.disabled ? 'cursor-pointer hover:-translate-y-2' : ''
  } ${props.onClick && props.disabled ? 'opacity-50' : ''}`;
  const aria = `${card.value}${card.color ? ` ${card.color}` : ''}`;
  return props.onClick ? (
    <button type="button" className={cls} style={{ background: bg }} onClick={props.onClick} disabled={props.disabled} aria-label={aria}>
      {content}
    </button>
  ) : (
    <div className={cls} style={{ background: bg }} role="img" aria-label={aria}>
      {content}
    </div>
  );
}
