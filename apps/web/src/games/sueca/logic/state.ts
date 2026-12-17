/** Estado autoritativo no servidor (apps/server/src/games/sueca/engine.ts). */
export const SUIT_NAME = {
  ouros: 'ouros ♦',
  espadas: 'espadas ♠',
  copas: 'copas ♥',
  paus: 'paus ♣',
} as const;
export const teamOfSeat = (players: string[], id: string) => players.indexOf(id) % 2;
