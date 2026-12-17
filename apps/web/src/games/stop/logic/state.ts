/** Estado autoritativo no servidor (apps/server/src/games/stop/engine.ts). */
export function startsWith(answer: string, letter: string): boolean {
  const n = answer
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
  return n.length >= 2 && n.startsWith(letter.toLowerCase());
}
