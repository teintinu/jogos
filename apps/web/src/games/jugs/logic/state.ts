export function jugFillPercent(amount: number, capacity: number): number {
  if (capacity <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((amount / capacity) * 100)));
}

export function jugStatus(
  target: number,
  amounts: [number, number],
  moves: number,
  finished: boolean,
): string {
  if (finished) return 'atingiu o alvo!';
  return `${amounts[0]} e ${amounts[1]} · ${moves} movimento(s) · alvo ${target}`;
}
