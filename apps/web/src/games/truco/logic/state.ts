import type { Card, TrucoAction, TrucoView } from '@jogos/shared';

/**
 * No Truco o estado AUTORITATIVO vive no servidor (apps/server/src/games/truco/engine.ts).
 * Aqui ficam apenas helpers puros para interpretar a visão filtrada recebida.
 */

export const RANK_ORDER: readonly Card['rank'][] = [
  '4',
  '5',
  '6',
  '7',
  'Q',
  'J',
  'K',
  'A',
  '2',
  '3',
];

export function manilhaRank(vira: Card): Card['rank'] {
  const i = RANK_ORDER.indexOf(vira.rank);
  return RANK_ORDER[(i + 1) % RANK_ORDER.length] as Card['rank'];
}

export function isManilha(card: Card, vira: Card): boolean {
  return card.rank === manilhaRank(vira);
}

export const RAISE_NAMES: Record<number, string> = {
  3: 'Truco',
  6: 'Seis',
  9: 'Nove',
  12: 'Doze',
};

export function nextRaiseValue(handValue: number): number | null {
  const steps = [1, 3, 6, 9, 12];
  return steps[steps.indexOf(handValue) + 1] ?? null;
}

export type AvailableAction = TrucoAction['type'];

/** Ações que a UI deve habilitar para este jogador. */
export function availableActions(v: TrucoView): AvailableAction[] {
  if (v.winnerId || v.currentPlayerId !== v.me) return [];
  if (v.pendingRaise) return ['accept', 'fold'];
  const actions: AvailableAction[] = ['play'];
  if (nextRaiseValue(v.handValue)) actions.push('truco');
  return actions;
}
