/**
 * Assentos da mesa (ver AGENTS.md › "Mesa, assentos e avatares").
 * Puro: só calcula posições — quem desenha é o `SeatRing` (`Seats.tsx`).
 */

/** Posição de um assento na moldura: cantos (bl/tl/tr/br), meios de lado (lm/tm/rm/bm) e quartos. */
export type SeatSlot =
  | 'bl'
  | 'tl'
  | 'tr'
  | 'br'
  | 'lm'
  | 'tm'
  | 'rm'
  | 'bm'
  | 'l25'
  | 'l75'
  | 't25'
  | 't75'
  | 'r25'
  | 'r75'
  | 'b25'
  | 'b75';

/** Volta da mesa em sentido horário, começando pelo jogador local (inferior esquerdo). */
export const RING_SLOTS: readonly SeatSlot[] = [
  'bl',
  'l75',
  'lm',
  'l25',
  'tl',
  't25',
  'tm',
  't75',
  'tr',
  'r25',
  'rm',
  'r75',
  'br',
  'b75',
  'bm',
  'b25',
];

/**
 * Ordem de preenchimento por número de participantes. O índice 0 é sempre `bl` (jogador local);
 * os seguintes entram no sentido horário, deixando a faixa inferior central livre para a mão do dono.
 */
const SLOTS_BY_COUNT: Record<number, readonly SeatSlot[]> = {
  2: ['bl', 'tr'],
  3: ['bl', 'tr', 'br'],
  4: ['bl', 'tr', 'br', 'tl'],
  5: ['bl', 'lm', 'tm', 'tr', 'br'],
  6: ['bl', 'lm', 'tl', 'tm', 'tr', 'br'],
  7: ['bl', 'lm', 'tl', 'tm', 'tr', 'rm', 'br'],
  8: ['bl', 'lm', 'tl', 'tm', 'tr', 'rm', 'br', 'bm'],
  9: ['bl', 'lm', 'tl', 't25', 't75', 'r25', 'r75', 'br', 'bm'],
  10: ['bl', 'lm', 'l25', 't25', 'tm', 'tr', 'rm', 'r75', 'b75', 'bm'],
  11: ['bl', 'l75', 'l25', 'tl', 'tm', 't75', 'r25', 'rm', 'br', 'b75', 'b25'],
  12: ['bl', 'l75', 'l25', 'tl', 't25', 't75', 'tr', 'r25', 'r75', 'br', 'b75', 'b25'],
};

/** Colunas de duplas: a minha equipe à esquerda, a adversária à direita. */
export const TEAM_SLOTS: { mine: readonly SeatSlot[]; theirs: readonly SeatSlot[] } = {
  mine: ['bl', 'tl', 'lm', 'l75', 'l25'],
  theirs: ['tr', 'br', 'rm', 'r75', 'r25'],
};

/** Distribui `count` assentos a volta da mesa (até 16; acima disso reaproveita a volta completa). */
export function seatSlots(count: number): SeatSlot[] {
  const fixed = SLOTS_BY_COUNT[count];
  if (fixed) return fixed.slice();
  const total = Math.min(Math.max(count, 2), RING_SLOTS.length);
  const used = new Set<number>();
  const out: SeatSlot[] = [];
  for (let i = 0; i < total; i++) {
    let idx = Math.round((i * RING_SLOTS.length) / total) % RING_SLOTS.length;
    while (used.has(idx)) idx = (idx + 1) % RING_SLOTS.length;
    used.add(idx);
    out.push(RING_SLOTS[idx] as SeatSlot);
  }
  return out;
}

export interface SeatAssignment {
  playerId: string;
  slot: SeatSlot;
}

/**
 * Assenta os jogadores na mesa: o jogador local sempre em `bl`.
 * Com `teamOf` (duplas) as equipes vão para as laterais esquerda/direita.
 */
export function assignSeats(
  players: readonly { id: string }[],
  meId: string,
  teamOf?: (playerId: string) => number | undefined,
): SeatAssignment[] {
  const me = players.find((p) => p.id === meId);
  const byRing = (list: readonly { id: string }[]): SeatAssignment[] => {
    const slots = seatSlots(list.length);
    return list.map((p, i) => ({ playerId: p.id, slot: slots[i] ?? 'bl' }));
  };
  if (!me) return byRing(players);

  const others = players.filter((p) => p.id !== me.id);

  if (teamOf) {
    const myTeam = teamOf(me.id);
    const allKnown = myTeam !== undefined && others.every((p) => teamOf(p.id) !== undefined);
    if (allKnown) {
      const mine = [me, ...others.filter((p) => teamOf(p.id) === myTeam)];
      const theirs = others.filter((p) => teamOf(p.id) !== myTeam);
      if (mine.length <= TEAM_SLOTS.mine.length && theirs.length <= TEAM_SLOTS.theirs.length) {
        return [
          ...mine.map((p, i) => ({
            playerId: p.id,
            slot: (TEAM_SLOTS.mine[i] ?? 'bl') as SeatSlot,
          })),
          ...theirs.map((p, i) => ({
            playerId: p.id,
            slot: (TEAM_SLOTS.theirs[i] ?? 'tr') as SeatSlot,
          })),
        ];
      }
    }
  }

  return byRing([me, ...others]);
}
