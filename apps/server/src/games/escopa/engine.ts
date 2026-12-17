import type { Card, EscopaAction, EscopaView } from '@jogos/shared';
import { deck40, sortHand } from '../cards.ts';
import {
  asEnum,
  asInt,
  asIntArray,
  asObject,
  type HiddenGameEngine,
  nextSeat,
  pushLog,
  rule,
  shuffle,
  teamMembers,
  teamOf,
} from '../types.ts';

/** Valor na Escopa/Escova: Ás=1 … 7=7, Valete=8, Dama=9, Rei=10. */
export function escopaValue(c: Card): number {
  if (c.rank === 'A') return 1;
  if (c.rank === 'J') return 8;
  if (c.rank === 'Q') return 9;
  if (c.rank === 'K') return 10;
  return Number(c.rank);
}

export interface EscopaState {
  players: string[];
  deck: Card[];
  hands: Record<string, Card[]>;
  table: Card[];
  turn: string;
  dealer: string;
  captured: Card[][];
  escovas: number[];
  scores: number[];
  lastCapturer: number | null;
  target: number;
  lastPlay: EscopaView['lastPlay'];
  lastHandSummary: string[] | null;
  over: boolean;
  log: string[];
}

const teams = (s: { players: string[] }) => (s.players.length === 4 ? 2 : s.players.length);

function dealRound(s: EscopaState): EscopaState {
  const deck = [...s.deck];
  const hands: Record<string, Card[]> = {};
  for (const p of s.players) hands[p] = sortHand(deck.splice(0, 3));
  return { ...s, deck, hands };
}

function newHand(s: EscopaState, dealer: string, rng: () => number): EscopaState {
  const deck = shuffle(deck40(), rng);
  const table = deck.splice(0, 4);
  return dealRound({
    ...s,
    deck,
    table,
    dealer,
    turn: nextSeat(s.players, dealer),
    captured: Array.from({ length: teams(s) }, () => []),
    escovas: Array(teams(s)).fill(0),
    lastCapturer: null,
    log: pushLog(s.log, 'Nova mão'),
  });
}

/** Subconjuntos (índices) da mesa que somam `target`. */
export function combos(table: Card[], target: number): number[][] {
  const out: number[][] = [];
  const rec = (i: number, sum: number, picked: number[]) => {
    if (sum === target && picked.length) out.push(picked);
    if (i >= table.length || sum >= target) return;
    rec(i + 1, sum + escopaValue(table[i] as Card), [...picked, i]);
    rec(i + 1, sum, picked);
  };
  rec(0, 0, []);
  return out;
}

function scoreHand(s: EscopaState): EscopaState {
  const n = teams(s);
  const pts = Array(n).fill(0) as number[];
  const lines: string[] = [];
  const best = (f: (cards: Card[]) => number, label: string) => {
    const vals = s.captured.map(f);
    const max = Math.max(...vals);
    const who = vals.flatMap((v, i) => (v === max ? [i] : []));
    if (who.length === 1 && max > 0) {
      const w = who[0] as number;
      pts[w] = (pts[w] ?? 0) + 1;
      lines.push(`${label}: equipe ${(who[0] as number) + 1}`);
    } else lines.push(`${label}: empate`);
  };
  best((c) => c.length, 'Mais cartas');
  best((c) => c.filter((x) => x.suit === 'ouros').length, 'Mais ouros');
  best((c) => c.filter((x) => x.rank === '7').length, 'Mais setes');
  const sb = s.captured.findIndex((c) => c.some((x) => x.rank === '7' && x.suit === 'ouros'));
  if (sb >= 0) {
    pts[sb] = (pts[sb] ?? 0) + 1;
    lines.push(`Sete belo (7♦): equipe ${sb + 1}`);
  }
  s.escovas.forEach((e, i) => {
    pts[i] = (pts[i] ?? 0) + e;
    if (e) lines.push(`Escovas da equipe ${i + 1}: ${e}`);
  });
  const scores = s.scores.map((v, i) => v + (pts[i] ?? 0));
  const max = Math.max(...scores);
  const leaders = scores.flatMap((v, i) => (v === max ? [i] : []));
  const over = max >= s.target && leaders.length === 1;
  return { ...s, scores, lastHandSummary: lines, over, log: pushLog(s.log, ...lines) };
}

export const escopaEngine: HiddenGameEngine<EscopaState, EscopaAction, EscopaView> = {
  init(playerIds, variant, rng) {
    const n = playerIds.length === 4 ? 2 : playerIds.length;
    const base = {
      players: [...playerIds],
      deck: [],
      hands: {},
      table: [],
      turn: playerIds[0] as string,
      dealer: playerIds.at(-1) as string,
      captured: [],
      escovas: [],
      scores: Array(n).fill(0),
      lastCapturer: null,
      target: Number(variant) || 21,
      lastPlay: null,
      lastHandSummary: null,
      over: false,
      log: [],
    } as EscopaState;
    return newHand(base, playerIds.at(-1) as string, rng);
  },

  parseAction(raw) {
    const o = asObject(raw);
    asEnum(o.type, ['play'] as const, 'type');
    return { type: 'play', card: asInt(o.card, 'card', 0, 2), capture: asIntArray(o.capture ?? [], 'capture', 40) };
  },

  act(s, p, a, rng) {
    rule(!s.over, 'Partida encerrada');
    rule(s.turn === p, 'Não é sua vez');
    const hand = s.hands[p] ?? [];
    const card = hand[a.card];
    rule(card, 'Carta inválida');
    rule(new Set(a.capture).size === a.capture.length, 'Captura repetida');
    rule(a.capture.every((i) => i >= 0 && i < s.table.length), 'Carta da mesa inválida');
    const team = teamOf(s.players, p);
    let table = [...s.table];
    const captured = s.captured.map((c) => [...c]);
    const escovas = [...s.escovas];
    let taken: Card[] = [];
    let escova = false;
    if (a.capture.length) {
      const sum = escopaValue(card) + a.capture.reduce((acc, i) => acc + escopaValue(table[i] as Card), 0);
      rule(sum === 15, 'A soma precisa dar 15');
      taken = a.capture.map((i) => table[i] as Card);
      table = table.filter((_, i) => !a.capture.includes(i));
      captured[team] = [...(captured[team] ?? []), card, ...taken];
      escova = table.length === 0;
    } else {
      table.push(card);
    }
    const lastDeal = s.deck.length === 0 && s.players.every((pl) => (pl === p ? hand.length === 1 : !(s.hands[pl] ?? []).length));
    if (escova && !lastDeal) escovas[team] = (escovas[team] ?? 0) + 1;

    let next: EscopaState = {
      ...s,
      hands: { ...s.hands, [p]: hand.filter((_, i) => i !== a.card) },
      table,
      captured,
      escovas,
      lastCapturer: a.capture.length ? team : s.lastCapturer,
      turn: nextSeat(s.players, p),
      lastPlay: { playerId: p, card, captured: taken, escova: escova && !lastDeal },
      log: pushLog(
        s.log,
        a.capture.length ? `${p} capturou ${taken.length + 1} carta(s)${escova && !lastDeal ? ' — ESCOVA!' : ''}` : `${p} descartou`,
      ),
    };
    if (s.players.some((pl) => (next.hands[pl] ?? []).length)) return next;
    if (next.deck.length) return dealRound(next);

    // fim da mão: mesa vai para quem capturou por último
    if (next.lastCapturer !== null && next.table.length) {
      const c = next.captured.map((x) => [...x]);
      c[next.lastCapturer] = [...(c[next.lastCapturer] ?? []), ...next.table];
      next = { ...next, captured: c, table: [] };
    }
    const scored = scoreHand(next);
    return scored.over ? scored : newHand(scored, nextSeat(s.players, s.dealer), rng);
  },

  view(s, p) {
    return {
      me: p,
      players: s.players,
      hand: s.hands[p] ?? [],
      handCounts: Object.fromEntries(s.players.map((pl) => [pl, s.hands[pl]?.length ?? 0])),
      table: s.table,
      deckCount: s.deck.length,
      turn: s.over ? null : s.turn,
      captured: s.captured.map((c) => c.length),
      escovas: s.escovas,
      scores: s.scores,
      teams: teams(s),
      target: s.target,
      lastPlay: s.lastPlay,
      lastHandSummary: s.lastHandSummary,
      over: s.over,
      log: s.log.slice(-10),
    };
  },

  activePlayers: (s) => (s.over ? [] : [s.turn]),
  result(s) {
    if (!s.over) return undefined;
    const max = Math.max(...s.scores);
    const w = s.scores.indexOf(max);
    return { winners: s.players.length === 4 ? teamMembers(s.players, w) : [s.players[w] as string] };
  },
  legalActions(s, p) {
    if (s.over || s.turn !== p) return [];
    const out: EscopaAction[] = [];
    (s.hands[p] ?? []).forEach((c, card) => {
      out.push({ type: 'play', card, capture: [] });
      for (const capture of combos(s.table, 15 - escopaValue(c))) out.push({ type: 'play', card, capture });
    });
    return out;
  },
  onTimeout(s, [p], rng) {
    if (!p) return s;
    const acts = escopaEngine.legalActions(s, p, rng);
    const best = acts.reduce((a, b) => (b.capture.length > a.capture.length ? b : a), acts[0] as EscopaAction);
    return escopaEngine.act(s, p, best, rng);
  },
};
