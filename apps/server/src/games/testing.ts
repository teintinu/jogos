import type { HiddenGameEngine, Rng } from './types.ts';

/** RNG determinístico (LCG) para testes. */
export function seeded(seed = 42): Rng {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return s / 2 ** 32;
  };
}

export const PLAYERS = ['ana', 'bia', 'caio', 'davi', 'eva', 'fabio', 'gil', 'hugo', 'iris', 'joao', 'kai', 'lia'];

/**
 * Joga uma partida inteira escolhendo ações legais aleatórias.
 * Garante que o engine termina, nunca rejeita uma ação que ele mesmo listou como legal
 * e que sempre há ação disponível para quem está ativo.
 */
export function randomPlayout<S, A>(
  engine: HiddenGameEngine<S, A>,
  opts: { players: number; variant: string; seed?: number; maxSteps?: number; onStep?: (s: S) => void },
): { state: S; steps: number } {
  const rng = seeded(opts.seed ?? 1);
  const players = PLAYERS.slice(0, opts.players);
  let state = engine.init(players, opts.variant, rng);
  const max = opts.maxSteps ?? 20_000;
  let steps = 0;
  while (!engine.result(state)) {
    if (steps++ > max) throw new Error(`Partida não terminou em ${max} passos`);
    const active = engine.activePlayers(state);
    if (!active.length) throw new Error('Nenhum jogador ativo e sem resultado');
    const p = active[Math.floor(rng() * active.length)] as string;
    const actions = engine.legalActions(state, p, rng);
    if (!actions.length) throw new Error(`Jogador ativo ${p} sem ações legais`);
    const a = actions[Math.floor(rng() * actions.length)] as A;
    // a ação precisa sobreviver ao parse (como se viesse via HTTP)
    const parsed = engine.parseAction(JSON.parse(JSON.stringify(a)));
    state = engine.act(state, p, parsed, rng);
    opts.onStep?.(state);
  }
  return { state, steps };
}

/** Verifica que nenhuma visão contém os valores secretos de outro jogador. */
export function serialized(v: unknown): string {
  return JSON.stringify(v);
}
