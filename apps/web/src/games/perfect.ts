import type { MoveOutcome, MoveRecord } from '@jogos/shared';

/**
 * Contrato de um jogo de INFORMAÇÃO PERFEITA (regras no cliente).
 * O estado é reconstruído por replay do log de jogadas — puro e determinístico.
 * Assento 0 = criador da sala (sempre começa), assento 1 = convidado.
 */
export interface PerfectGame<S, M> {
  init(variant: string): S;
  /** Aplica a jogada; lança Error se for ilegal. Não deve mutar `s`. */
  apply(s: S, move: M, variant: string): S;
  /** Assento de quem joga agora. */
  toMove(s: S): number;
  /** undefined = em andamento; winner null = empate. */
  result(s: S, variant: string): { winner: number | null } | undefined;
  /** Todas as jogadas legais (testes, dicas de UI, bots). */
  legalMoves(s: S, variant: string): M[];
}

/** Reconstrói o estado. Jogadas ilegais no log são ignoradas (ambos os clientes fazem igual). */
export function replayGame<S, M>(game: PerfectGame<S, M>, moves: MoveRecord[], variant: string): S {
  let s = game.init(variant);
  for (const m of [...moves].sort((a, b) => a.turnNumber - b.turnNumber)) {
    try {
      s = game.apply(s, m.move as M, variant);
    } catch {
      /* jogada corrompida/maliciosa */
    }
  }
  return s;
}

/** Outcome declarado ao servidor depois de uma jogada. */
export function outcomeFor<S, M>(
  game: PerfectGame<S, M>,
  s: S,
  playerIds: string[],
  variant: string,
): MoveOutcome {
  const r = game.result(s, variant);
  if (r) {
    const winnerId = r.winner === null ? null : (playerIds[r.winner] ?? null);
    return { kind: 'finished', winnerId, reason: winnerId ? 'normal' : 'draw' };
  }
  return { kind: 'next', nextPlayerId: playerIds[game.toMove(s)] as string };
}

/** Partida aleatória até o fim (testes). */
export function randomPerfectPlayout<S, M>(
  game: PerfectGame<S, M>,
  variant: string,
  seed = 1,
  maxSteps = 5000,
): { state: S; steps: number } {
  let x = seed >>> 0 || 1;
  const rnd = () => {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0;
    return x / 2 ** 32;
  };
  let s = game.init(variant);
  let steps = 0;
  while (!game.result(s, variant)) {
    if (steps++ > maxSteps) throw new Error('Partida não terminou');
    const legal = game.legalMoves(s, variant);
    if (!legal.length) throw new Error('Sem jogadas legais e sem resultado');
    const m = legal[Math.floor(rnd() * legal.length)] as M;
    s = game.apply(s, JSON.parse(JSON.stringify(m)) as M, variant);
  }
  return { state: s, steps };
}
