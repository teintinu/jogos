import {
  BS_FLEET,
  BS_SIZE,
  type BattleshipAction,
  type BattleshipView,
  type ShipPlacement,
  type ShotMark,
} from '@jogos/shared';
import {
  asEnum,
  asInt,
  asIntArray,
  asObject,
  GameRuleError,
  type HiddenGameEngine,
  type Rng,
  rule,
  shuffle,
} from '../types.ts';

interface Ship {
  cells: number[];
}

export interface BattleshipState {
  players: [string, string];
  variant: string;
  phase: 'setup' | 'battle' | 'over';
  ships: Record<string, Ship[]>;
  /** tiros recebidos por jogador: casa → resultado */
  shots: Record<string, Record<number, ShotMark>>;
  turn: string;
  winnerId: string | null;
  lastShots: { by: string; cells: number[] } | null;
}

const other = (s: BattleshipState, p: string) => (s.players[0] === p ? s.players[1] : s.players[0]);

export function shipCells(p: ShipPlacement): number[] | null {
  const out: number[] = [];
  for (let i = 0; i < p.len; i++) {
    const r = p.row + (p.dir === 'v' ? i : 0);
    const c = p.col + (p.dir === 'h' ? i : 0);
    if (r < 0 || c < 0 || r >= BS_SIZE || c >= BS_SIZE) return null;
    out.push(r * BS_SIZE + c);
  }
  return out;
}

/** Valida a frota: tamanhos exatos, dentro do tabuleiro, sem sobreposição. */
export function validateFleet(placements: ShipPlacement[]): Ship[] {
  const lens = placements.map((p) => p.len).sort();
  rule(lens.join() === [...BS_FLEET].sort().join(), `A frota deve ter navios de tamanho ${BS_FLEET.join(', ')}`);
  const used = new Set<number>();
  return placements.map((p) => {
    const cells = shipCells(p);
    rule(cells, 'Navio fora do tabuleiro');
    for (const c of cells) {
      rule(!used.has(c), 'Navios sobrepostos');
      used.add(c);
    }
    return { cells };
  });
}

export function randomFleet(rng: Rng): ShipPlacement[] {
  for (;;) {
    const placed: ShipPlacement[] = [];
    const used = new Set<number>();
    let ok = true;
    for (const len of BS_FLEET) {
      let done = false;
      for (let tries = 0; tries < 200 && !done; tries++) {
        const p: ShipPlacement = {
          len,
          dir: rng() < 0.5 ? 'h' : 'v',
          row: Math.floor(rng() * BS_SIZE),
          col: Math.floor(rng() * BS_SIZE),
        };
        const cells = shipCells(p);
        if (cells && cells.every((c) => !used.has(c))) {
          for (const c of cells) used.add(c);
          placed.push(p);
          done = true;
        }
      }
      if (!done) ok = false;
    }
    if (ok) return placed;
  }
}

const isSunk = (ship: Ship, shots: Record<number, ShotMark>) => ship.cells.every((c) => shots[c]);

function afloat(s: BattleshipState, p: string): number {
  const shots = s.shots[p] ?? {};
  return (s.ships[p] ?? []).filter((sh) => !isSunk(sh, shots)).length;
}

function shotsAllowed(s: BattleshipState, p: string): number {
  return s.variant === 'salva' ? Math.max(1, afloat(s, p)) : 1;
}

function fire(s: BattleshipState, p: string, cells: number[]): BattleshipState {
  rule(s.phase === 'battle', 'Ainda não é hora de atirar');
  rule(s.turn === p, 'Não é sua vez');
  const target = other(s, p);
  const prev = s.shots[target] ?? {};
  const allowed = Math.min(shotsAllowed(s, p), BS_SIZE * BS_SIZE - Object.keys(prev).length);
  rule(cells.length === allowed, `Você deve disparar ${allowed} tiro(s)`);
  rule(new Set(cells).size === cells.length, 'Tiros repetidos');
  for (const c of cells) {
    rule(c >= 0 && c < BS_SIZE * BS_SIZE, 'Casa inválida');
    rule(!prev[c], 'Você já atirou nessa casa');
  }
  const shots = { ...prev };
  const ships = s.ships[target] ?? [];
  for (const c of cells) shots[c] = ships.some((sh) => sh.cells.includes(c)) ? 'hit' : 'miss';
  for (const sh of ships) if (isSunk(sh, shots)) for (const c of sh.cells) shots[c] = 'sunk';
  const next: BattleshipState = {
    ...s,
    shots: { ...s.shots, [target]: shots },
    turn: target,
    lastShots: { by: p, cells },
  };
  if (ships.every((sh) => isSunk(sh, shots))) return { ...next, phase: 'over', winnerId: p };
  return next;
}

function place(s: BattleshipState, p: string, placements: ShipPlacement[]): BattleshipState {
  rule(s.phase === 'setup', 'A frota já foi posicionada');
  rule(!s.ships[p]?.length, 'Você já posicionou sua frota');
  const ships = { ...s.ships, [p]: validateFleet(placements) };
  const bothReady = s.players.every((pl) => ships[pl]?.length);
  return { ...s, ships, phase: bothReady ? 'battle' : 'setup' };
}

export const battleshipEngine: HiddenGameEngine<BattleshipState, BattleshipAction, BattleshipView> = {
  init(playerIds, variant) {
    const [a, b] = playerIds as [string, string];
    return {
      players: [a, b],
      variant,
      phase: 'setup',
      ships: {},
      shots: { [a]: {}, [b]: {} },
      turn: a,
      winnerId: null,
      lastShots: null,
    };
  },

  parseAction(raw) {
    const o = asObject(raw);
    const type = asEnum(o.type, ['place', 'random', 'fire'] as const, 'type');
    if (type === 'random') return { type };
    if (type === 'fire') return { type, cells: asIntArray(o.cells, 'cells', 10) };
    if (!Array.isArray(o.ships) || o.ships.length > 10) throw new GameRuleError('ships inválido');
    return {
      type,
      ships: o.ships.map((x) => {
        const sh = asObject(x);
        return {
          row: asInt(sh.row, 'row', 0, BS_SIZE - 1),
          col: asInt(sh.col, 'col', 0, BS_SIZE - 1),
          len: asInt(sh.len, 'len', 1, 5),
          dir: asEnum(sh.dir, ['h', 'v'] as const, 'dir'),
        };
      }),
    };
  },

  act(s, p, a, rng) {
    rule(s.players.includes(p), 'Jogador fora da partida');
    rule(s.phase !== 'over', 'Partida encerrada');
    if (a.type === 'random') return place(s, p, randomFleet(rng));
    if (a.type === 'place') return place(s, p, a.ships);
    return fire(s, p, a.cells);
  },

  view(s, p) {
    const opp = other(s, p);
    const incoming = s.shots[p] ?? {};
    const outgoing = s.shots[opp] ?? {};
    // Navios inimigos afundados: só os tamanhos (a posição já aparece como 'sunk' nos tiros)
    const enemySunk = (s.ships[opp] ?? []).filter((sh) => isSunk(sh, outgoing)).map((sh) => sh.cells.length);
    return {
      phase: s.phase,
      me: p,
      opponent: opp,
      ready: Object.fromEntries(s.players.map((pl) => [pl, !!s.ships[pl]?.length])),
      myShips: (s.ships[p] ?? []).map((sh) => ({ cells: sh.cells, sunk: isSunk(sh, incoming) })),
      incoming,
      outgoing,
      enemySunk,
      shotsThisTurn: s.phase === 'battle' ? shotsAllowed(s, s.turn) : 0,
      turn: s.phase === 'battle' ? s.turn : null,
      winnerId: s.winnerId,
      lastShots: s.lastShots,
    };
  },

  activePlayers(s) {
    if (s.phase === 'over') return [];
    if (s.phase === 'setup') return s.players.filter((p) => !s.ships[p]?.length);
    return [s.turn];
  },

  result: (s) => (s.phase === 'over' && s.winnerId ? { winners: [s.winnerId] } : undefined),

  legalActions(s, p, rng) {
    if (s.phase === 'setup') return s.ships[p]?.length ? [] : [{ type: 'random' }];
    if (s.phase !== 'battle' || s.turn !== p) return [];
    const prev = s.shots[other(s, p)] ?? {};
    const free = Array.from({ length: BS_SIZE * BS_SIZE }, (_, i) => i).filter((i) => !prev[i]);
    const n = Math.min(shotsAllowed(s, p), free.length);
    return [0, 1, 2].map(() => ({ type: 'fire' as const, cells: shuffle(free, rng).slice(0, n) }));
  },

  onTimeout(s, playerIds, rng) {
    let next = s;
    for (const p of playerIds) {
      const [a] = battleshipEngine.legalActions(next, p, rng);
      if (a) next = battleshipEngine.act(next, p, a, rng);
    }
    return next;
  },
};
