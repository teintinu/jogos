import type { MirrorView } from '@jogos/shared';

export function mirrorRoleLabel(view: MirrorView): string {
  if (view.players.length === 1) return 'Você resolve sozinho: use o padrão como referência';
  if (view.me === view.guide) return 'Você é o guia: veja o padrão e destaque as casas erradas';
  return 'Você é o montador: troque as peças até igualar o padrão do guia';
}

export function mirrorCorrectCount(current: readonly string[], target: readonly string[]): number {
  let total = 0;
  for (let i = 0; i < target.length; i++) if (current[i] === target[i]) total++;
  return total;
}
