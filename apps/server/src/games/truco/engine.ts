import type {
  Card,
  Rank,
  Suit,
  TrucoAction,
  TrucoPlayedCard,
  TrucoView,
} from '@jogos/shared';
import { cardLabel } from '@jogos/shared';
import { GameRuleError, type HiddenGameEngine, type Rng, shuffle } from '../types.ts';

/**
 * Truco Paulista 1×1 (simplificado):
 * - 40 cartas, 3 para cada jogador, vira define a manilha (próximo rank).
 * - Melhor de 3 vazas; empate na 1ª → quem ganhar a 2ª leva; etc.
 * - Truco: 1 → 3 → 6 → 9 → 12. Quem pede não pode pedir de novo em seguida.
 * - Partida até 12 pontos.
 */

export const RANKS: Rank[] = ['4', '5', '6', '7', 'Q', 'J', 'K', 'A', '2', '3'];
export const SUITS: Suit[] = ['ouros', 'espadas', 'copas', 'paus']; // força crescente da manilha
const RAISE_STEPS = [1, 3, 6, 9, 12];
export const WINNING_SCORE = 12;

export interface TrucoState {
  players: [string, string];
  deck: Card[];
  hands: Record<string, Card[]>;
  vira: Card;
  table: TrucoPlayedCard[];
  lastTrick: TrucoPlayedCard[];
  trickWinners: (string | null)[];
  /** De quem é a vez de jogar carta. */
  turn: string;
  /** Quem começou a mão (alterna a cada mão). */
  handStarter: string;
  score: Record<string, number>;
  handValue: number;
  pendingRaise: { by: string; value: number } | null;
  lastRaiser: string | null;
  handNumber: number;
  winnerId: string | null;
  log: string[];
}

export function manilhaRank(vira: Card): Rank {
  const idx = RANKS.indexOf(vira.rank);
  return RANKS[(idx + 1) % RANKS.length] as Rank;
}

export function cardStrength(card: Card, vira: Card): number {
  if (card.rank === manilhaRank(vira)) return 100 + SUITS.indexOf(card.suit);
  return RANKS.indexOf(card.rank);
}

export function newDeck(): Card[] {
  return SUITS.flatMap((suit) => RANKS.map((rank) => ({ rank, suit })));
}

/** undefined = mão continua; string = vencedor da mão; null = mão empatada (ninguém pontua). */
export function resolveHand(winners: (string | null)[]): string | null | undefined {
  const counts = new Map<string, number>();
  for (const w of winners) if (w) counts.set(w, (counts.get(w) ?? 0) + 1);
  for (const [p, c] of counts) if (c >= 2) return p;
  if (winners.length >= 2) {
    const [a, b] = winners;
    if (a === null && b) return b;
    if (a && b === null) return a;
  }
  if (winners.length >= 3) return winners.find((w) => w !== null) ?? null;
  return undefined;
}

function other(state: TrucoState, playerId: string): string {
  return state.players[0] === playerId ? state.players[1] : state.players[0];
}

function dealHand(state: TrucoState, starter: string, rng: Rng): TrucoState {
  const deck = shuffle(newDeck(), rng);
  const [p1, p2] = state.players;
  const hands: Record<string, Card[]> = { [p1]: deck.slice(0, 3), [p2]: deck.slice(3, 6) };
  const vira = deck[6] as Card;
  return {
    ...state,
    deck: deck.slice(7),
    hands,
    vira,
    table: [],
    trickWinners: [],
    turn: starter,
    handStarter: starter,
    handValue: 1,
    pendingRaise: null,
    lastRaiser: null,
    handNumber: state.handNumber + 1,
    log: [...state.log, `Mão ${state.handNumber + 1}: vira ${cardLabel(vira)}`].slice(-30),
  };
}

function finishHand(
  state: TrucoState,
  handWinner: string | null,
  rng: Rng,
): TrucoState {
  const score = { ...state.score };
  const log = [...state.log];
  if (handWinner) {
    score[handWinner] = (score[handWinner] ?? 0) + state.handValue;
    log.push(`Mão vencida por ${handWinner} (+${state.handValue})`);
  } else {
    log.push('Mão empatada — ninguém pontua');
  }
  const champion = state.players.find((p) => (score[p] ?? 0) >= WINNING_SCORE) ?? null;
  const next: TrucoState = { ...state, score, log };
  if (champion) {
    return { ...next, winnerId: champion, pendingRaise: null, log: [...log, `Fim de jogo: ${champion}`] };
  }
  return dealHand(next, other(state, state.handStarter), rng);
}

export const trucoEngine: HiddenGameEngine<TrucoState, TrucoAction, TrucoView> = {
  init(playerIds, _variant, rng) {
    const [p1, p2] = playerIds;
    if (!p1 || !p2 || playerIds.length !== 2) throw new GameRuleError('Truco 1×1 exige 2 jogadores');
    const base: TrucoState = {
      players: [p1, p2],
      deck: [],
      hands: {},
      vira: { rank: '4', suit: 'ouros' },
      table: [],
      lastTrick: [],
      trickWinners: [],
      turn: p1,
      handStarter: p1,
      score: { [p1]: 0, [p2]: 0 },
      handValue: 1,
      pendingRaise: null,
      lastRaiser: null,
      handNumber: 0,
      winnerId: null,
      log: [],
    };
    return dealHand(base, p1, rng);
  },

  parseAction(raw) {
    if (!raw || typeof raw !== 'object' || !('type' in raw)) throw new GameRuleError('Ação inválida');
    const a = raw as Record<string, unknown>;
    switch (a.type) {
      case 'play':
        if (typeof a.cardIndex !== 'number' || !Number.isInteger(a.cardIndex))
          throw new GameRuleError('cardIndex inválido');
        return { type: 'play', cardIndex: a.cardIndex };
      case 'truco':
      case 'accept':
      case 'fold':
        return { type: a.type };
      default:
        throw new GameRuleError(`Ação desconhecida: ${String(a.type)}`);
    }
  },

  act(state, playerId, action, rng) {
    if (state.winnerId) throw new GameRuleError('Partida encerrada');
    if (!state.players.includes(playerId)) throw new GameRuleError('Jogador não está na partida');

    // Resposta a um pedido de truco
    if (state.pendingRaise) {
      if (playerId === state.pendingRaise.by)
        throw new GameRuleError('Aguardando o oponente responder ao truco');
      if (action.type === 'accept') {
        return {
          ...state,
          handValue: state.pendingRaise.value,
          pendingRaise: null,
          log: [...state.log, `${playerId} aceitou (vale ${state.pendingRaise.value})`],
        };
      }
      if (action.type === 'fold') {
        const raiser = state.pendingRaise.by;
        return finishHand(
          { ...state, pendingRaise: null, log: [...state.log, `${playerId} correu`] },
          raiser,
          rng,
        );
      }
      throw new GameRuleError('Responda ao truco: aceitar ou correr');
    }

    if (playerId !== state.turn) throw new GameRuleError('Não é sua vez');

    if (action.type === 'truco') {
      if (state.lastRaiser === playerId) throw new GameRuleError('Você já pediu; aguarde o oponente');
      const idx = RAISE_STEPS.indexOf(state.handValue);
      const value = RAISE_STEPS[idx + 1];
      if (!value) throw new GameRuleError('A mão já vale o máximo');
      return {
        ...state,
        pendingRaise: { by: playerId, value },
        lastRaiser: playerId,
        log: [...state.log, `${playerId} pediu ${value === 3 ? 'TRUCO' : value}!`],
      };
    }

    if (action.type !== 'play') throw new GameRuleError('Nenhum truco pendente');

    const hand = state.hands[playerId] ?? [];
    const card = hand[action.cardIndex];
    if (!card) throw new GameRuleError('Carta inválida');

    const newHand = hand.filter((_, i) => i !== action.cardIndex);
    const table = [...state.table, { playerId, card }];
    let next: TrucoState = {
      ...state,
      hands: { ...state.hands, [playerId]: newHand },
      table,
      turn: other(state, playerId),
    };

    if (table.length < 2) return next;

    // Vaza completa
    const [first, second] = table as [TrucoPlayedCard, TrucoPlayedCard];
    const s1 = cardStrength(first.card, state.vira);
    const s2 = cardStrength(second.card, state.vira);
    const trickWinner = s1 === s2 ? null : s1 > s2 ? first.playerId : second.playerId;
    const trickWinners = [...state.trickWinners, trickWinner];
    next = {
      ...next,
      table: [],
      lastTrick: table,
      trickWinners,
      // Quem ganhou a vaza começa a próxima; empate → quem abriu a vaza.
      turn: trickWinner ?? first.playerId,
      log: [
        ...next.log,
        `Vaza ${trickWinners.length}: ${trickWinner ? `${trickWinner} venceu` : 'empate (cangou)'}`,
      ],
    };

    const handWinner = resolveHand(trickWinners);
    if (handWinner === undefined) return next;
    return finishHand(next, handWinner, rng);
  },

  view(state, playerId) {
    const opponent = other(state, playerId);
    return {
      me: playerId,
      opponent,
      myHand: state.hands[playerId] ?? [],
      opponentCardCount: state.hands[opponent]?.length ?? 0,
      vira: state.vira,
      table: state.table,
      lastTrick: state.lastTrick,
      trickWinners: state.trickWinners,
      score: state.score,
      handValue: state.handValue,
      pendingRaise: state.pendingRaise,
      currentPlayerId: currentPlayer(state),
      handNumber: state.handNumber,
      winnerId: state.winnerId,
      log: state.log.slice(-10),
    };
  },

  activePlayers(state) {
    const p = currentPlayer(state);
    return p ? [p] : [];
  },

  result(state) {
    return state.winnerId ? { winners: [state.winnerId] } : undefined;
  },

  legalActions(state, playerId) {
    if (currentPlayer(state) !== playerId) return [];
    if (state.pendingRaise) return [{ type: 'accept' }, { type: 'fold' }];
    const plays: TrucoAction[] = (state.hands[playerId] ?? []).map((_, i) => ({ type: 'play', cardIndex: i }));
    const canRaise =
      state.lastRaiser !== playerId && RAISE_STEPS.indexOf(state.handValue) < RAISE_STEPS.length - 1;
    return canRaise ? [...plays, { type: 'truco' }] : plays;
  },

  /** Tempo estourado: joga a primeira carta (ou corre do truco) automaticamente. */
  onTimeout(state, playerIds, rng) {
    const p = playerIds[0];
    if (!p) return state;
    const action: TrucoAction = state.pendingRaise ? { type: 'fold' } : { type: 'play', cardIndex: 0 };
    return trucoEngine.act(state, p, action, rng);
  },
};

function currentPlayer(state: TrucoState): string | null {
  if (state.winnerId) return null;
  if (state.pendingRaise) return other(state, state.pendingRaise.by);
  return state.turn;
}
