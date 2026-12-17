import { BS_FLEET, BS_SIZE, type ShipPlacement } from '@jogos/shared';

/** Estado autoritativo no servidor; aqui só helpers para o posicionamento manual. */
export function cellsOf(p: ShipPlacement): number[] | null {
  const out: number[] = [];
  for (let i = 0; i < p.len; i++) {
    const r = p.row + (p.dir === 'v' ? i : 0);
    const c = p.col + (p.dir === 'h' ? i : 0);
    if (r >= BS_SIZE || c >= BS_SIZE) return null;
    out.push(r * BS_SIZE + c);
  }
  return out;
}

export function canPlace(placed: ShipPlacement[], p: ShipPlacement): boolean {
  const cells = cellsOf(p);
  if (!cells) return false;
  const used = new Set(placed.flatMap((x) => cellsOf(x) ?? []));
  return cells.every((c) => !used.has(c));
}

export const nextLen = (placed: ShipPlacement[]) => BS_FLEET[placed.length];
