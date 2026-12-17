import type { SheddingAction, SheddingView } from '@jogos/shared';
import {
  asEnum,
  asInt,
  asObject,
  type HiddenGameEngine,
  nextSeat,
  pushLog,
  type Rng,
  rule,
  shuffle,
} from '../types.ts';

/**
 * Motor genérico de jogos de descarte (Quatro Cores, Mau Mau):
 * combina por cor/naipe ou valor, cartas de efeito (pular, inverter, comprar N) e curinga
 * que escolhe a cor/naipe. Quem esvaziar a mão primeiro vence.
 */
export interface SheddingConfig<C extends { id: number }, W extends string> {
  handSize: number;
  buildDeck(): C[];
  /** a carta pode abrir a mesa? (normalmente só cartas sem efeito) */
  isStartCard(c: C): boolean;
  suitOf(c: C): W | null;
  valueOf(c: C): string;
  isWild(c: C): boolean;
  effect(c: C): { skip?: boolean; reverse?: boolean; draw?: number };
  /** com compra acumulada pendente, quais cartas podem ser empilhadas */
  canStack(c: C, variant: string): boolean;
  /** compras acumulam nesta variante? */
  stacking(variant: string): boolean;
  wildChoices: readonly W[];
  lastCallPenalty: number;
  lastCallName: string;
  label(c: C): string;
}

export interface SheddingState<C, W extends string> {
  players: string[];
  variant: string;
  deck: C[];
  discard: C[];
  hands: Record<string, C[]>;
  current: W;
  direction: 1 | -1;
  turn: string;
  pendingDraw: number;
  drewThisTurn: boolean;
  winnerId: string | null;
  log: string[];
}

export function makeSheddingEngine<C extends { id: number }, W extends string>(
  cfg: SheddingConfig<C, W>,
): HiddenGameEngine<SheddingState<C, W>, SheddingAction<W>, SheddingView<C, W>> {
  type S = SheddingState<C, W>;
  const top = (s: S) => s.discard[s.discard.length - 1] as C;

  function draw(s: S, p: string, n: number, rng: Rng): S {
    let deck = [...s.deck];
    let discard = [...s.discard];
    const hand = [...(s.hands[p] ?? [])];
    for (let i = 0; i < n; i++) {
      if (!deck.length) {
        // reembaralha o descarte (menos a carta do topo)
        const keep = discard.pop() as C;
        deck = shuffle(discard, rng);
        discard = [keep];
        if (!deck.length) break;
      }
      hand.push(deck.shift() as C);
    }
    return { ...s, deck, discard, hands: { ...s.hands, [p]: hand } };
  }

  function playable(s: S, p: string): number[] {
    if (s.winnerId || s.turn !== p) return [];
    const hand = s.hands[p] ?? [];
    const t = top(s);
    return hand.flatMap((c, i) => {
      if (s.pendingDraw > 0) return cfg.canStack(c, s.variant) ? [i] : [];
      const ok = cfg.isWild(c) || cfg.suitOf(c) === s.current || cfg.valueOf(c) === cfg.valueOf(t);
      return ok ? [i] : [];
    });
  }

  function advance(s: S, from: string, steps = 1): string {
    return nextSeat(s.players, from, steps * s.direction);
  }

  const engine: HiddenGameEngine<S, SheddingAction<W>, SheddingView<C, W>> = {
    init(playerIds, variant, rng) {
      let deck = shuffle(cfg.buildDeck(), rng);
      const hands: Record<string, C[]> = {};
      for (const p of playerIds) hands[p] = deck.splice(0, cfg.handSize);
      const startIdx = deck.findIndex((c) => cfg.isStartCard(c));
      const first = deck.splice(startIdx, 1)[0] as C;
      deck = [...deck];
      return {
        players: [...playerIds],
        variant,
        deck,
        discard: [first],
        hands,
        current: cfg.suitOf(first) as W,
        direction: 1,
        turn: playerIds[0] as string,
        pendingDraw: 0,
        drewThisTurn: false,
        winnerId: null,
        log: [`Mesa abre com ${cfg.label(first)}`],
      };
    },

    parseAction(raw) {
      const o = asObject(raw);
      const type = asEnum(o.type, ['play', 'draw', 'pass'] as const, 'type');
      if (type !== 'play') return { type };
      return {
        type,
        card: asInt(o.card, 'card', 0, 200),
        choose: o.choose === undefined ? undefined : asEnum(o.choose, cfg.wildChoices, 'choose'),
        last: o.last === true,
      };
    },

    act(s, p, a, rng) {
      rule(!s.winnerId, 'Partida encerrada');
      rule(s.turn === p, 'Não é sua vez');

      if (a.type === 'draw') {
        rule(!s.drewThisTurn, 'Você já comprou nesta vez');
        if (s.pendingDraw > 0) {
          // aceita a compra acumulada e perde a vez
          const n = s.pendingDraw;
          const next = draw(s, p, n, rng);
          return { ...next, pendingDraw: 0, turn: advance(s, p), log: pushLog(s.log, `${p} comprou ${n}`) };
        }
        return { ...draw(s, p, 1, rng), drewThisTurn: true, log: pushLog(s.log, `${p} comprou 1`) };
      }

      if (a.type === 'pass') {
        rule(s.drewThisTurn, 'Compre uma carta antes de passar');
        return { ...s, drewThisTurn: false, turn: advance(s, p), log: pushLog(s.log, `${p} passou`) };
      }

      const hand = s.hands[p] ?? [];
      rule(playable(s, p).includes(a.card), 'Essa carta não pode ser jogada agora');
      const card = hand[a.card] as C;
      if (cfg.isWild(card)) rule(a.choose, 'Escolha a cor/naipe');
      const rest = hand.filter((_, i) => i !== a.card);
      let next: S = {
        ...s,
        hands: { ...s.hands, [p]: rest },
        discard: [...s.discard, card],
        current: cfg.isWild(card) ? (a.choose as W) : (cfg.suitOf(card) as W),
        drewThisTurn: false,
        log: pushLog(s.log, `${p} jogou ${cfg.label(card)}${cfg.isWild(card) ? ` → ${a.choose}` : ''}`),
      };
      if (!rest.length) return { ...next, winnerId: p, log: pushLog(next.log, `${p} venceu!`) };

      // penalidade por não avisar a última carta
      if (rest.length === 1 && !a.last && cfg.lastCallPenalty > 0) {
        next = draw(next, p, cfg.lastCallPenalty, rng);
        next = { ...next, log: pushLog(next.log, `${p} esqueceu de dizer "${cfg.lastCallName}" (+${cfg.lastCallPenalty})`) };
      }

      const fx = cfg.effect(card);
      let direction = next.direction;
      let steps = 1;
      if (fx.reverse) {
        direction = (direction * -1) as 1 | -1;
        if (s.players.length === 2) steps = 2; // com 2 jogadores, inverter = pular
      }
      if (fx.skip) steps = 2;
      let pendingDraw = next.pendingDraw;
      if (fx.draw) {
        pendingDraw += fx.draw;
        if (!cfg.stacking(s.variant)) {
          // sem acúmulo: o próximo compra imediatamente e perde a vez
          const victim = nextSeat(s.players, p, direction);
          next = draw({ ...next, direction }, victim, pendingDraw, rng);
          next = { ...next, log: pushLog(next.log, `${victim} comprou ${pendingDraw}`) };
          pendingDraw = 0;
          steps = 2;
        }
      }
      return { ...next, direction, pendingDraw, turn: nextSeat(s.players, p, steps * direction) };
    },

    view(s, p) {
      return {
        me: p,
        players: s.players,
        hand: s.hands[p] ?? [],
        handCounts: Object.fromEntries(s.players.map((pl) => [pl, s.hands[pl]?.length ?? 0])),
        top: top(s),
        current: s.current,
        direction: s.direction,
        turn: s.winnerId ? null : s.turn,
        pendingDraw: s.pendingDraw,
        drewThisTurn: s.turn === p && s.drewThisTurn,
        playable: playable(s, p),
        deckCount: s.deck.length,
        winnerId: s.winnerId,
        log: s.log.slice(-10),
      };
    },

    activePlayers: (s) => (s.winnerId ? [] : [s.turn]),
    result: (s) => (s.winnerId ? { winners: [s.winnerId] } : undefined),

    legalActions(s, p, rng) {
      if (s.winnerId || s.turn !== p) return [];
      const out: SheddingAction<W>[] = playable(s, p).map((card) => {
        const c = (s.hands[p] ?? [])[card] as C;
        return {
          type: 'play',
          card,
          last: (s.hands[p] ?? []).length === 2 ? rng() < 0.9 : undefined,
          choose: cfg.isWild(c) ? (cfg.wildChoices[Math.floor(rng() * cfg.wildChoices.length)] as W) : undefined,
        };
      });
      if (!s.drewThisTurn) out.push({ type: 'draw' });
      else out.push({ type: 'pass' });
      return out;
    },

    onTimeout(s, [p], rng) {
      if (!p) return s;
      const acts = engine.legalActions(s, p, rng);
      const play = acts.find((a) => a.type === 'play');
      if (play) return engine.act(s, p, { ...play, last: true }, rng);
      let next = engine.act(s, p, { type: 'draw' }, rng);
      if (next.turn === p && next.drewThisTurn) next = engine.act(next, p, { type: 'pass' }, rng);
      return next;
    },
  };
  return engine;
}

