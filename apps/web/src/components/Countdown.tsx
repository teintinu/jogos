import { useEffect, useState } from 'react';

export function formatRemaining(ms: number): string {
  if (ms <= 0) return '0:00';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function Countdown(props: { deadline: number | null; onExpire?: () => void }) {
  const now = useNow(props.deadline && props.deadline - Date.now() < 3600_000 ? 250 : 15_000);
  const { deadline, onExpire } = props;
  const remaining = deadline ? deadline - now : null;
  const expired = remaining !== null && remaining <= 0;

  useEffect(() => {
    if (expired) onExpire?.();
  }, [expired, onExpire]);

  if (remaining === null) return null;
  const urgent = remaining < 10_000;
  return (
    <span
      className={`font-mono tabular-nums ${urgent ? 'text-clay-400 animate-pulse' : 'text-cream-200'}`}
    >
      ⏱ {formatRemaining(remaining)}
    </span>
  );
}

/** Chip de contagem regressiva do prazo da jogada (dashboard e header da partida). */
export function TurnCountdown({
  remaining,
  total,
  mine,
  compact,
}: {
  remaining: number;
  total: number;
  mine: boolean;
  compact?: boolean;
}) {
  const urgent = remaining < Math.min(60_000, total * 0.2);
  const expired = remaining <= 0;
  return (
    <span
      className={`shrink-0 rounded-lg font-mono tabular-nums ${compact ? 'px-1.5 py-0.5 text-sm' : 'px-2 py-1 text-sm'} ${
        expired
          ? 'bg-zinc-700/40 text-cream-300'
          : urgent
            ? 'animate-pulse bg-clay-600/30 text-clay-400'
            : mine
              ? 'bg-brass-500/20 text-brass-400'
              : 'bg-felt-950/60 text-cream-200'
      }`}
      title="Tempo restante para a próxima jogada"
    >
      ⏱ {expired ? 'esgotado' : formatRemaining(remaining)}
    </span>
  );
}

/** Contagem viva (atualiza sozinha) com callback ao expirar. */
export function LiveTurnCountdown(props: {
  deadline: number;
  totalSec: number;
  mine: boolean;
  onExpire?: () => void;
  compact?: boolean;
}) {
  const now = useNow(props.deadline - Date.now() < 3600_000 ? 500 : 15_000);
  const remaining = props.deadline - now;
  const expired = remaining <= 0;
  const { onExpire } = props;
  useEffect(() => {
    if (expired) onExpire?.();
  }, [expired, onExpire]);
  return <TurnCountdown remaining={remaining} total={props.totalSec * 1000} mine={props.mine} compact={props.compact} />;
}
