import type { Card, RummyAction, RummyGame, RummyView } from '@jogos/shared';
import { buildDeck, rankValue, removeAt, sortHand } from '../cards.ts';
import {
  asEnum,
  asInt,
  asIntArray,
  asObject,
  type HiddenGameEngine,
  nextSeat,
  pushLog,
  type Rng,
  rule,
  shuffle,
  teamMembers,
  teamOf,
} from '../types.ts';

/**
 * Motor compartilhado de Buraco e Tranca:
 * 2 baralhos, 11 cartas, 2 mortos, compra do monte ou o lixo inteiro, baixa jogos,
 * canastras (7+ cartas), batida e contagem de pontos por mão até a meta.
 */
export interface RummyConfig {
  /** 'sequence' (Buraco: mesmo naipe em sequência) ou 'set' (Tranca: mesmo valor) */
  meldKind: 'sequence' | 'set';
  /** 3 vermelhos viram bônus automaticamente (Tranca) */
  redThrees: boolean;
  /** 3 preto descartado tranca o lixo para o próximo (Tranca) */
  blackThreeLocks: boolean;
  /** precisa usar a carta do topo ao pegar o lixo */
  mustUseTop(variant: string): boolean;
  /** exige canastra limpa para bater (senão qualquer canastra) */
  cleanCanastraToGoOut: boolean;
  cardValue(c: Card): number;
  target: number;
  maxHands: number;
}

export interface RummyState {
  players: string[];
  variant: string;
  teams: number;
  deck: Card[];
  discard: Card[];
  hands: Record<string, Card[]>;
  mortos: Card[][];
  mortoTaken: boolean[];
  games: Card[][][];
  redThrees: number[];
  turn: string;
  dealer: string;
  phase: 'draw' | 'play' | 'over';
  mustUse: number | null;
  locked: boolean;
  wentOut: number | null;
  /** vezes jogadas nesta mão (trava contra ciclos infinitos de lixo) */
  turns: number;
  scores: number[];
  handNumber: number;
  lastHandSummary: string[] | null;
  log: string[];
}

export const isWild = (c: Card) => c.rank === '2';
const MAX_TURNS_PER_HAND = 400;
const isRed3 = (c: Card) => c.rank === '3' && (c.suit === 'ouros' || c.suit === 'copas');
const isBlack3 = (c: Card) => c.rank === '3' && (c.suit === 'espadas' || c.suit === 'paus');

/* ------------------------------------------------------------------ validação de jogos */

/** Sequência do mesmo naipe, ≥3 cartas, no máximo 1 curinga (2). Devolve as cartas ordenadas. */
export function orderSequence(cards: Card[]): Card[] | null {
  if (cards.length < 3 || cards.length > 14) return null;
  const twos = cards.filter(isWild);
  const others = cards.filter((c) => !isWild(c));
  const suit = others[0]?.suit ?? twos[0]?.suit;
  if (!suit || others.some((c) => c.suit !== suit || c.rank === 'JOKER')) return null;

  let best: Card[] | null = null;
  let bestWilds = 99;
  // cada 2 pode ser natural (se do naipe) ou curinga
  for (let mask = 0; mask < 1 << twos.length; mask++) {
    const naturalTwos = twos.filter((t, i) => mask & (1 << i) && t.suit === suit);
    if (naturalTwos.length !== twos.filter((_, i) => mask & (1 << i)).length) continue;
    const wilds = twos.filter((_, i) => !(mask & (1 << i)));
    if (wilds.length > 1 || wilds.length >= bestWilds) continue;
    const naturals = [...others, ...naturalTwos];
    const aces = naturals.filter((c) => c.rank === 'A');
    for (let am = 0; am < 1 << aces.length; am++) {
      const val = (c: Card) => {
        if (c.rank !== 'A') return rankValue(c.rank);
        return am & (1 << aces.indexOf(c)) ? 14 : 1;
      };
      const vals = naturals.map(val);
      if (new Set(vals).size !== vals.length) continue;
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const gaps = max - min + 1 - naturals.length;
      if (gaps > wilds.length) continue;
      const extra = wilds.length - gaps;
      if (extra && max === 14 && min === 1) continue;
      const byVal = new Map(naturals.map((c) => [val(c), c]));
      const ordered: Card[] = [];
      const pool = [...wilds];
      if (extra && max === 14) ordered.push(pool.shift() as Card);
      for (let v = min; v <= max; v++) ordered.push(byVal.get(v) ?? (pool.shift() as Card));
      if (pool.length) ordered.push(pool.shift() as Card);
      best = ordered;
      bestWilds = wilds.length;
    }
  }
  return best;
}

/** Trinca/jogo do mesmo valor, ≥3 cartas, no máximo 1 curinga; 3s não formam jogo. */
export function orderSet(cards: Card[]): Card[] | null {
  if (cards.length < 3) return null;
  const naturals = cards.filter((c) => !isWild(c));
  const wilds = cards.filter(isWild);
  if (naturals.length < 2 || wilds.length > 1) return null;
  const rank = naturals[0]?.rank;
  if (!rank || rank === '3' || rank === 'JOKER' || naturals.some((c) => c.rank !== rank)) return null;
  return [...naturals, ...wilds];
}

export function describeGame(cards: Card[], kind: RummyConfig['meldKind']): RummyGame {
  const wildUsed =
    kind === 'set'
      ? cards.some(isWild)
      : (() => {
          // curinga = 2 fora do lugar natural
          const suit = cards.find((c) => !isWild(c))?.suit;
          return cards.some((c, i) => {
            if (!isWild(c)) return false;
            if (c.suit !== suit) return true;
            const prev = cards[i - 1];
            const next = cards[i + 1];
            return !((prev && prev.rank === 'A') || (next && next.rank === '3'));
          });
        })();
  return { cards, canastra: cards.length >= 7, clean: !wildUsed };
}

/* ------------------------------------------------------------------ motor */

export function makeRummyEngine(cfg: RummyConfig): HiddenGameEngine<RummyState, RummyAction, RummyView> {
  type S = RummyState;
  const order = (cards: Card[]) => (cfg.meldKind === 'sequence' ? orderSequence(cards) : orderSet(cards));
  const team = (s: S, p: string) => teamOf(s.players, p);

  function hasCanastraForOut(s: S, t: number): boolean {
    return (s.games[t] ?? []).some((g) => {
      const d = describeGame(g, cfg.meldKind);
      return d.canastra && (d.clean || !cfg.cleanCanastraToGoOut);
    });
  }
  const mortoAvailable = (s: S, t: number) => !s.mortoTaken[t] && s.mortos.length > 0;
  const canGoOut = (s: S, t: number) => !mortoAvailable(s, t) && hasCanastraForOut(s, t);

  /** Compra do monte; na Tranca, 3 vermelho vai para a mesa e compra outra. */
  function drawFromDeck(s: S, p: string): S | null {
    const deck = [...s.deck];
    const hand = [...(s.hands[p] ?? [])];
    const red = [...s.redThrees];
    for (;;) {
      const c = deck.shift();
      if (!c) return null;
      if (cfg.redThrees && isRed3(c)) {
        red[team(s, p)] = (red[team(s, p)] ?? 0) + 1;
        continue;
      }
      hand.push(c);
      return { ...s, deck, hands: { ...s.hands, [p]: sortHand(hand) }, redThrees: red };
    }
  }

  /** Remove 3 vermelhos de uma mão recém-recebida (Tranca) repondo do monte. */
  function cleanRedThrees(s: S, p: string): S {
    if (!cfg.redThrees) return s;
    let next = s;
    for (;;) {
      const hand = next.hands[p] ?? [];
      const i = hand.findIndex(isRed3);
      if (i < 0) return next;
      const red = [...next.redThrees];
      red[team(next, p)] = (red[team(next, p)] ?? 0) + 1;
      next = { ...next, hands: { ...next.hands, [p]: hand.filter((_, k) => k !== i) }, redThrees: red };
      const drawn = drawFromDeck(next, p);
      if (!drawn) return next;
      next = drawn;
    }
  }

  /** A carta pode ser usada num jogo (novo, com 2 cartas da mão, ou acrescentada)? */
  function usages(s: S, p: string, cardIdx: number): RummyAction[] {
    const hand = s.hands[p] ?? [];
    const card = hand[cardIdx] as Card;
    const out: RummyAction[] = [];
    (s.games[team(s, p)] ?? []).forEach((g, gi) => {
      if (order([...g, card])) out.push({ type: 'add', game: gi, cards: [cardIdx] });
    });
    for (let i = 0; i < hand.length; i++) {
      for (let j = i + 1; j < hand.length; j++) {
        if (i === cardIdx || j === cardIdx) continue;
        if (order([card, hand[i] as Card, hand[j] as Card])) out.push({ type: 'meld', cards: [cardIdx, i, j] });
      }
    }
    return out;
  }

  function newHand(s: S, dealer: string, rng: Rng): S {
    const deck = shuffle(buildDeck({ copies: 2 }), rng);
    const hands: Record<string, Card[]> = {};
    for (const p of s.players) hands[p] = sortHand(deck.splice(0, 11));
    const mortos = [deck.splice(0, 11), deck.splice(0, 11)];
    const discard = [deck.shift() as Card];
    let next: S = {
      ...s,
      deck,
      discard,
      hands,
      mortos,
      mortoTaken: Array(s.teams).fill(false),
      games: Array.from({ length: s.teams }, () => []),
      redThrees: Array(s.teams).fill(0),
      dealer,
      turn: nextSeat(s.players, dealer),
      phase: 'draw',
      mustUse: null,
      locked: false,
      wentOut: null,
      turns: 0,
      handNumber: s.handNumber + 1,
      log: pushLog(s.log, `Mão ${s.handNumber + 1}`),
    };
    for (const p of s.players) next = cleanRedThrees(next, p);
    return next;
  }

  function scoreHand(s: S, rng: Rng): S {
    const lines: string[] = [];
    const scores = [...s.scores];
    for (let t = 0; t < s.teams; t++) {
      let pts = 0;
      for (const g of s.games[t] ?? []) {
        const d = describeGame(g, cfg.meldKind);
        pts += g.reduce((a, c) => a + cfg.cardValue(c), 0);
        if (d.canastra) pts += d.clean ? 200 : 100;
      }
      if (s.wentOut === t) pts += 100;
      if (cfg.redThrees) pts += 100 * (s.redThrees[t] ?? 0);
      for (const p of teamMembers(s.players, t)) pts -= (s.hands[p] ?? []).reduce((a, c) => a + cfg.cardValue(c), 0);
      if (!s.mortoTaken[t]) pts -= 100;
      scores[t] = (scores[t] ?? 0) + pts;
      lines.push(`Equipe ${t + 1}: ${pts >= 0 ? '+' : ''}${pts}`);
    }
    const max = Math.max(...scores);
    const leaders = scores.filter((x) => x === max).length;
    const over = (max >= cfg.target || s.handNumber >= cfg.maxHands) && leaders === 1;
    const done: S = { ...s, scores, lastHandSummary: lines, log: pushLog(s.log, ...lines) };
    return over ? { ...done, phase: 'over' } : newHand(done, nextSeat(s.players, s.dealer), rng);
  }

  /** Mão ficou vazia: pega o morto ou bate. `afterDiscard` = vazio por descarte. */
  function onEmptyHand(s: S, p: string, afterDiscard: boolean, rng: Rng): S {
    const t = team(s, p);
    if (mortoAvailable(s, t)) {
      const [morto, ...mortos] = s.mortos;
      const mortoTaken = [...s.mortoTaken];
      mortoTaken[t] = true;
      let next: S = {
        ...s,
        mortos,
        mortoTaken,
        hands: { ...s.hands, [p]: sortHand(morto ?? []) },
        log: pushLog(s.log, `${p} pegou o morto`),
      };
      next = cleanRedThrees(next, p);
      return afterDiscard ? { ...next, turn: nextSeat(s.players, p), phase: 'draw', mustUse: null } : next;
    }
    return scoreHand({ ...s, wentOut: t, log: pushLog(s.log, `${p} bateu!`) }, rng);
  }

  /** Validação comum: ação que deixa a mão com 0/1 carta precisa poder pegar morto ou bater. */
  function checkRemaining(s: S, p: string, remaining: number, afterGames: Card[][]) {
    if (remaining >= 2) return;
    const t = team(s, p);
    const sim = { ...s, games: s.games.map((g, i) => (i === t ? afterGames : g)) };
    rule(
      mortoAvailable(s, t) || canGoOut(sim, t),
      cfg.cleanCanastraToGoOut
        ? 'Para bater é preciso ter pego o morto e ter uma canastra limpa'
        : 'Para bater é preciso ter pego o morto e ter uma canastra',
    );
  }

  const engine: HiddenGameEngine<S, RummyAction, RummyView> = {
    init(playerIds, variant, rng) {
      const teams = playerIds.length === 4 ? 2 : playerIds.length;
      const base: S = {
        players: [...playerIds],
        variant,
        teams,
        deck: [],
        discard: [],
        hands: {},
        mortos: [],
        mortoTaken: [],
        games: [],
        redThrees: [],
        turn: playerIds[0] as string,
        dealer: playerIds.at(-1) as string,
        phase: 'draw',
        mustUse: null,
        locked: false,
        wentOut: null,
        turns: 0,
        scores: Array(teams).fill(0),
        handNumber: 0,
        lastHandSummary: null,
        log: [],
      };
      return newHand(base, playerIds.at(-1) as string, rng);
    },

    parseAction(raw) {
      const o = asObject(raw);
      const type = asEnum(o.type, ['draw', 'meld', 'add', 'discard'] as const, 'type');
      if (type === 'draw') return { type, from: asEnum(o.from, ['deck', 'discard'] as const, 'from') };
      if (type === 'discard') return { type, card: asInt(o.card, 'card', 0, 200) };
      if (type === 'meld') return { type, cards: asIntArray(o.cards, 'cards', 14) };
      return { type, game: asInt(o.game, 'game', 0, 60), cards: asIntArray(o.cards, 'cards', 14) };
    },

    act(s, p, a, rng) {
      rule(s.phase !== 'over', 'Partida encerrada');
      rule(s.turn === p, 'Não é sua vez');
      const t = team(s, p);
      const hand = s.hands[p] ?? [];

      if (a.type === 'draw') {
        rule(s.phase === 'draw', 'Você já comprou nesta vez');
        if (a.from === 'deck') {
          const next = drawFromDeck(s, p);
          if (!next) return scoreHand({ ...s, log: pushLog(s.log, 'O monte acabou') }, rng);
          return { ...next, phase: 'play', locked: false };
        }
        rule(s.discard.length > 0, 'O lixo está vazio');
        rule(!s.locked, 'O lixo está trancado por um 3 preto');
        const top = s.discard[s.discard.length - 1] as Card;
        const newHandCards = sortHand([...hand, ...s.discard]);
        const next: S = {
          ...s,
          discard: [],
          hands: { ...s.hands, [p]: newHandCards },
          phase: 'play',
          locked: false,
          mustUse: cfg.mustUseTop(s.variant) ? (top.id ?? null) : null,
          log: pushLog(s.log, `${p} pegou o lixo (${s.discard.length} cartas)`),
        };
        if (next.mustUse !== null) {
          const idx = newHandCards.findIndex((c) => c.id === top.id);
          rule(usages(next, p, idx).length > 0, 'Você só pode pegar o lixo se puder usar a carta do topo');
        }
        return next;
      }

      rule(s.phase === 'play', 'Compre uma carta primeiro');

      if (a.type === 'meld' || a.type === 'add') {
        rule(new Set(a.cards).size === a.cards.length && a.cards.length > 0, 'Cartas inválidas');
        rule(a.cards.every((i) => i >= 0 && i < hand.length), 'Carta inválida');
        const { removed, rest } = removeAt(hand, a.cards);
        if (cfg.blackThreeLocks) rule(!removed.some((c) => isBlack3(c)), '3 preto não forma jogo');
        const games = [...(s.games[t] ?? [])];
        if (a.type === 'meld') {
          const ordered = order(removed);
          rule(ordered, cfg.meldKind === 'sequence' ? 'Jogo inválido: precisa ser sequência do mesmo naipe' : 'Jogo inválido: precisa ser do mesmo valor');
          games.push(ordered);
        } else {
          const g = games[a.game];
          rule(g, 'Jogo inexistente');
          const ordered = order([...g, ...removed]);
          rule(ordered, 'Essas cartas não encaixam nesse jogo');
          games[a.game] = ordered;
        }
        checkRemaining(s, p, rest.length, games);
        const mustUse = s.mustUse !== null && removed.some((c) => c.id === s.mustUse) ? null : s.mustUse;
        const next: S = {
          ...s,
          hands: { ...s.hands, [p]: rest },
          games: s.games.map((g, i) => (i === t ? games : g)),
          mustUse,
          log: pushLog(s.log, `${p} ${a.type === 'meld' ? 'baixou um jogo' : 'acrescentou a um jogo'}`),
        };
        return rest.length === 0 ? onEmptyHand(next, p, false, rng) : next;
      }

      // descarte
      const card = hand[a.card];
      rule(card, 'Carta inválida');
      rule(
        s.mustUse === null || !hand.some((c) => c.id === s.mustUse),
        'Use a carta que pegou do lixo antes de descartar',
      );
      const rest = hand.filter((_, i) => i !== a.card);
      if (rest.length === 0) checkRemaining(s, p, 0, s.games[t] ?? []);
      const next: S = {
        ...s,
        hands: { ...s.hands, [p]: rest },
        discard: [...s.discard, card],
        locked: cfg.blackThreeLocks && isBlack3(card),
        mustUse: null,
      };
      if (rest.length === 0) return onEmptyHand(next, p, true, rng);
      if (s.turns + 1 >= MAX_TURNS_PER_HAND) return scoreHand({ ...next, log: pushLog(next.log, 'Limite de jogadas da mão') }, rng);
      return { ...next, turn: nextSeat(s.players, p), phase: 'draw', turns: s.turns + 1 };
    },

    view(s, p) {
      const t = team(s, p);
      const mustCard = s.mustUse === null ? null : ((s.hands[p] ?? []).find((c) => c.id === s.mustUse) ?? null);
      return {
        me: p,
        players: s.players,
        teams: s.teams,
        myTeam: t,
        hand: s.hands[p] ?? [],
        handCounts: Object.fromEntries(s.players.map((pl) => [pl, s.hands[pl]?.length ?? 0])),
        games: s.games.map((tg) => tg.map((g) => describeGame(g, cfg.meldKind))),
        discard: s.discard,
        deckCount: s.deck.length,
        mortoTaken: s.mortoTaken,
        mortosLeft: s.mortos.length,
        redThrees: s.redThrees,
        turn: s.phase === 'over' ? null : s.turn,
        phase: s.phase,
        mustUse: s.turn === p ? mustCard : null,
        discardLocked: s.locked,
        canGoOut: canGoOut(s, t),
        scores: s.scores,
        handNumber: s.handNumber,
        target: cfg.target,
        lastHandSummary: s.lastHandSummary,
        log: s.log.slice(-12),
      };
    },

    activePlayers: (s) => (s.phase === 'over' ? [] : [s.turn]),

    result(s) {
      if (s.phase !== 'over') return undefined;
      const max = Math.max(...s.scores);
      const w = s.scores.indexOf(max);
      return { winners: s.players.length === 4 ? teamMembers(s.players, w) : [s.players[w] as string] };
    },

    legalActions(s, p) {
      if (s.phase === 'over' || s.turn !== p) return [];
      if (s.phase === 'draw') {
        const out: RummyAction[] = [{ type: 'draw', from: 'deck' }];
        if (s.discard.length && !s.locked) {
          try {
            engine.act(s, p, { type: 'draw', from: 'discard' }, () => 0);
            out.push({ type: 'draw', from: 'discard' });
          } catch {
            /* não pode pegar o lixo */
          }
        }
        return out;
      }
      const hand = s.hands[p] ?? [];
      const candidates: RummyAction[] = [];
      const mustIdx = s.mustUse === null ? -1 : hand.findIndex((c) => c.id === s.mustUse);
      if (mustIdx >= 0) candidates.push(...usages(s, p, mustIdx));
      else {
        hand.forEach((_, i) => {
          candidates.push(...usages(s, p, i).slice(0, 3));
          candidates.push({ type: 'discard', card: i });
        });
      }
      return candidates.filter((a) => {
        try {
          engine.act(s, p, a, () => 0);
          return true;
        } catch {
          return false;
        }
      });
    },

    onTimeout(s, [p], rng) {
      if (!p) return s;
      let next = s.phase === 'draw' ? engine.act(s, p, { type: 'draw', from: 'deck' }, rng) : s;
      if (next.phase !== 'play' || next.turn !== p) return next;
      for (let guard = 0; guard < 30 && next.turn === p && next.phase === 'play'; guard++) {
        const acts = engine.legalActions(next, p, rng);
        const a = acts.find((x) => x.type === 'discard') ?? acts[0];
        if (!a) break;
        next = engine.act(next, p, a, rng);
      }
      return next;
    },
  };
  return engine;
}
