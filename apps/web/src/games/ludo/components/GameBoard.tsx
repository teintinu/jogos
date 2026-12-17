import type { LudoView } from '@jogos/shared';
import { ErrorText, LogList, nameOf, PlayerStrip, useAction, WaitingView } from '../../../components/GameKit';
import type { GameModuleProps } from '../../types';
import { BASE0, COLOR_HEX, COLOR_NAME, HOME0, PATH0, rotate, SAFE_CELLS, tokenCell } from '../logic/state';

const DIE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const key = (r: number, c: number) => `${r},${c}`;

/** Cor de fundo de cada casa do tabuleiro 15×15. */
const CELL_BG = (() => {
  const m = new Map<string, string>();
  for (let k = 0; k < 4; k++) {
    const tint = `${COLOR_HEX[k]}`;
    // quadrante da base
    for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) m.set(key(...rotate([r, c], k)), `${tint}33`);
    for (const rc of BASE0) m.set(key(...rotate(rc, k)), `${tint}88`);
    for (const rc of HOME0) m.set(key(...rotate(rc, k)), `${tint}cc`);
    m.set(key(...rotate([6, 1], k)), `${tint}cc`);
  }
  for (const [r, c] of PATH0) if (!m.has(key(r, c))) m.set(key(r, c), '#f5f5f4');
  for (let r = 6; r <= 8; r++) for (let c = 6; c <= 8; c++) m.set(key(r, c), '#57534e');
  return m;
})();
const SAFE = new Set(SAFE_CELLS.map(([r, c]) => key(r, c)));

export function GameBoard({ room, me, hiddenView, sendAction }: GameModuleProps) {
  const v = hiddenView as LudoView | null;
  const { act, busy, error } = useAction(sendAction);
  if (!v) return <WaitingView />;

  const myTurn = v.turn === v.me;
  const at = new Map<string, { player: string; token: number; color: number }[]>();
  for (const p of v.players) {
    const color = v.colors[p] as number;
    (v.tokens[p] ?? []).forEach((pos, token) => {
      const [r, c] = tokenCell(color, pos, token);
      const list = at.get(key(r, c)) ?? [];
      list.push({ player: p, token, color });
      at.set(key(r, c), list);
    });
  }

  const cells = [];
  for (let r = 0; r < 15; r++) {
    for (let c = 0; c < 15; c++) {
      const here = at.get(key(r, c)) ?? [];
      cells.push(
        <div
          key={key(r, c)}
          className="relative flex aspect-square flex-wrap items-center justify-center gap-px"
          style={{ background: CELL_BG.get(key(r, c)) ?? 'transparent' }}
        >
          {SAFE.has(key(r, c)) && here.length === 0 && <span className="text-[10px] text-zinc-500">★</span>}
          {here.map((t) => {
            const canMove = myTurn && t.player === v.me && v.movable.includes(t.token);
            return (
              <button
                key={`${t.player}-${t.token}`}
                type="button"
                disabled={!canMove || busy}
                onClick={() => act({ type: 'move', token: t.token })}
                aria-label={`Peão ${t.token + 1} ${COLOR_NAME[t.color]}`}
                className={`rounded-full border-2 border-white shadow ${here.length > 1 ? 'size-[45%]' : 'size-[75%]'} ${
                  canMove ? 'animate-pulse ring-2 ring-zinc-900' : ''
                }`}
                style={{ background: COLOR_HEX[t.color] }}
              />
            );
          })}
        </div>,
      );
    }
  }

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <PlayerStrip
        room={room}
        me={me}
        active={v.turn ? [v.turn] : []}
        extra={(id) => (
          <span style={{ color: COLOR_HEX[v.colors[id] ?? 0] }}>
            ● {(v.tokens[id] ?? []).filter((t) => t === 56).length}/4
          </span>
        )}
      />
      <p className="flex items-center gap-2 text-sm text-cream-200">
        {v.die && <span className="text-4xl">{DIE[v.die]}</span>}
        {myTurn
          ? v.movable.length
            ? 'Toque no peão que vai andar.'
            : 'Sem jogada.'
          : v.turn
            ? `Vez de ${nameOf(room, v.turn)}`
            : ''}
      </p>
      <div className="grid w-full max-w-lg rounded-xl border-4 border-stone-700" style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))' }}>
        {cells}
      </div>
      <ErrorText error={error} />
      <LogList log={v.log} room={room} />
    </div>
  );
}
