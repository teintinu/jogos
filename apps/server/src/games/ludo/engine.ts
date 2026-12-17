import type { LudoAction, LudoView } from '@jogos/shared';
import { asEnum, asInt, asObject, type HiddenGameEngine, nextSeat, pushLog, type Rng, rollDie, rule } from '../types.ts';

/**
 * Ludo: 4 peões por jogador. Dado sorteado pelo servidor no início de cada vez.
 * Progresso: -1 base, 0–50 trilha (51 casas), 51–55 corredor final, 56 = chegou (exato).
 * Sai da base com 6 (variante rápida: 1 ou 6). Tirou 6 joga de novo (3 seis seguidos perde a vez).
 * Parar sobre peão inimigo sozinho fora de casa segura o manda para a base.
 */
export const TRACK = 52;
export const FINISH = 56;

export interface LudoState {
  players: string[];
  variant: string;
  colors: Record<string, number>;
  tokens: Record<string, number[]>;
  turn: string;
  die: number;
  sixes: number;
  winnerId: string | null;
  log: string[];
}

/** casa absoluta 0..51 (ou null fora da trilha comum) */
export function absolute(color: number, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (color * 13 + progress) % TRACK;
}

/** casas seguras: saídas e estrelas (saída + 8) */
export const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

function canExit(s: LudoState, die: number) {
  return die === 6 || (s.variant === 'rapido' && die === 1);
}

export function movable(s: LudoState, p: string): number[] {
  if (s.winnerId || s.turn !== p) return [];
  return (s.tokens[p] ?? []).flatMap((pos, i) => {
    if (pos === FINISH) return [];
    if (pos < 0) return canExit(s, s.die) ? [i] : [];
    return pos + s.die <= FINISH ? [i] : [];
  });
}

function roll(s: LudoState, rng: Rng, sameTurn: boolean): LudoState {
  const die = rollDie(rng);
  const sixes = sameTurn ? s.sixes + (die === 6 ? 1 : 0) : die === 6 ? 1 : 0;
  return { ...s, die, sixes, log: pushLog(s.log, `${s.turn} tirou ${die}`) };
}

/** Avança até alguém ter jogada (pulando quem não pode mover). */
function settle(s: LudoState, rng: Rng): LudoState {
  let next = s;
  for (let guard = 0; guard < 50 && !next.winnerId; guard++) {
    if (next.sixes >= 3) {
      next = { ...next, log: pushLog(next.log, `${next.turn} tirou três 6 e perdeu a vez`) };
    } else if (movable(next, next.turn).length) return next;
    next = roll({ ...next, turn: nextSeat(next.players, next.turn), sixes: 0 }, rng, false);
  }
  return next;
}

export const ludoEngine: HiddenGameEngine<LudoState, LudoAction, LudoView> = {
  init(playerIds, variant, rng) {
    // 2 jogadores ficam em cores opostas
    const colorList = playerIds.length === 2 ? [0, 2] : [0, 1, 2, 3];
    const colors = Object.fromEntries(playerIds.map((p, i) => [p, colorList[i] as number]));
    const s: LudoState = {
      players: [...playerIds],
      variant,
      colors,
      tokens: Object.fromEntries(playerIds.map((p) => [p, [-1, -1, -1, -1]])),
      turn: playerIds[0] as string,
      die: 0,
      sixes: 0,
      winnerId: null,
      log: [],
    };
    return settle(roll(s, rng, false), rng);
  },

  parseAction(raw) {
    const o = asObject(raw);
    asEnum(o.type, ['move'] as const, 'type');
    return { type: 'move', token: asInt(o.token, 'token', 0, 3) };
  },

  act(s, p, a, rng) {
    rule(!s.winnerId, 'Partida encerrada');
    rule(s.turn === p, 'Não é sua vez');
    rule(movable(s, p).includes(a.token), 'Esse peão não pode andar');
    const mineTokens = [...(s.tokens[p] ?? [])];
    const cur = mineTokens[a.token] as number;
    const nextPos = cur < 0 ? 0 : cur + s.die;
    mineTokens[a.token] = nextPos;
    let tokens = { ...s.tokens, [p]: mineTokens };
    let log = s.log;

    // captura
    const abs = absolute(s.colors[p] as number, nextPos);
    if (abs !== null && !SAFE.has(abs)) {
      for (const o of s.players) {
        if (o === p) continue;
        const theirs = tokens[o] ?? [];
        const hits = theirs.flatMap((pos, i) => (absolute(s.colors[o] as number, pos) === abs ? [i] : []));
        if (hits.length === 1) {
          const updated = [...theirs];
          updated[hits[0] as number] = -1;
          tokens = { ...tokens, [o]: updated };
          log = pushLog(log, `${p} capturou um peão de ${o}`);
        }
      }
    }

    let next: LudoState = { ...s, tokens, log };
    if (mineTokens.every((x) => x === FINISH)) return { ...next, winnerId: p, log: pushLog(log, `${p} venceu!`) };
    if (s.die === 6 && s.sixes < 3) next = roll(next, rng, true);
    else next = roll({ ...next, turn: nextSeat(s.players, p), sixes: 0 }, rng, false);
    return settle(next, rng);
  },

  view(s, p) {
    return {
      me: p,
      players: s.players,
      colors: s.colors,
      tokens: s.tokens,
      turn: s.winnerId ? null : s.turn,
      die: s.winnerId ? null : s.die,
      movable: movable(s, p),
      sixes: s.sixes,
      winnerId: s.winnerId,
      log: s.log.slice(-10),
    };
  },

  activePlayers: (s) => (s.winnerId ? [] : [s.turn]),
  result: (s) => (s.winnerId ? { winners: [s.winnerId] } : undefined),
  legalActions: (s, p) => movable(s, p).map((token) => ({ type: 'move' as const, token })),
  onTimeout(s, [p], rng) {
    if (!p) return s;
    const [token] = movable(s, p);
    return token === undefined ? s : ludoEngine.act(s, p, { type: 'move', token }, rng);
  },
};
