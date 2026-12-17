import { type Card, RANKS_52 } from '@jogos/shared';

/** Estado autoritativo no servidor; aqui só a checagem local para habilitar o botão "Bater". */
const value = (r: Card['rank']) => RANKS_52.indexOf(r) + 1;

export function isGroup(cards: Card[]): boolean {
  if (cards.length !== 3) return false;
  const [a, b, c] = cards as [Card, Card, Card];
  if (a.rank === b.rank && b.rank === c.rank) return new Set(cards.map((x) => x.suit)).size === 3;
  if (a.suit !== b.suit || b.suit !== c.suit) return false;
  const seq = (v: number[]) => v[1] === (v[0] as number) + 1 && v[2] === (v[1] as number) + 1;
  const vals = cards.map((x) => value(x.rank)).sort((x, y) => x - y);
  return seq(vals) || seq(vals.map((v) => (v === 1 ? 14 : v)).sort((x, y) => x - y));
}

export function canKnock(cards: Card[]): boolean {
  if (!cards.length) return true;
  const [first, ...rest] = cards as [Card, ...Card[]];
  for (let i = 0; i < rest.length; i++)
    for (let j = i + 1; j < rest.length; j++)
      if (
        isGroup([first, rest[i] as Card, rest[j] as Card]) &&
        canKnock(rest.filter((_, k) => k !== i && k !== j))
      )
        return true;
  return false;
}
