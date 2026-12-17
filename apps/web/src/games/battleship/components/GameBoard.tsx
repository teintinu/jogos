import { BS_FLEET, BS_SHIP_NAMES, BS_SIZE, type BattleshipView, type ShipPlacement } from '@jogos/shared';
import { useEffect, useState } from 'react';
import { ErrorText, SquareGrid, toggle, useAction, WaitingView } from '../../../components/GameKit';
import type { GameModuleProps } from '../../types';
import { canPlace, cellsOf, nextLen } from '../logic/state';

const MARK = { miss: '·', hit: '🔥', sunk: '☠️' } as const;

export function GameBoard({ hiddenView, sendAction, isMyTurn }: GameModuleProps) {
  const v = hiddenView as BattleshipView | null;
  const { act, busy, error } = useAction(sendAction);
  const [placed, setPlaced] = useState<ShipPlacement[]>([]);
  const [dir, setDir] = useState<'h' | 'v'>('h');
  const [aim, setAim] = useState<number[]>([]);
  useEffect(() => setAim([]), [v?.turn, v?.lastShots]);

  if (!v) return <WaitingView />;

  if (v.phase === 'setup') {
    if (v.ready[v.me]) return <WaitingView text="Frota posicionada. Aguardando o oponente…" />;
    const len = nextLen(placed);
    const used = new Set(placed.flatMap((p) => cellsOf(p) ?? []));
    return (
      <div className="flex w-full flex-col items-center gap-3">
        <p className="text-center text-sm text-cream-300">
          {len
            ? `Posicione: ${BS_SHIP_NAMES[len]} (${len} casas) — toque na casa inicial`
            : 'Frota completa! Confirme.'}
        </p>
        <div className="flex gap-2">
          <button type="button" className="btn-ghost text-sm" onClick={() => setDir(dir === 'h' ? 'v' : 'h')}>
            Direção: {dir === 'h' ? '→ horizontal' : '↓ vertical'}
          </button>
          <button type="button" className="btn-ghost text-sm" onClick={() => setPlaced([])}>
            Limpar
          </button>
        </div>
        <SquareGrid
          rows={BS_SIZE}
          cols={BS_SIZE}
          maxWidth="26rem"
          onCell={(r, c) => {
            if (!len) return;
            const p: ShipPlacement = { row: r, col: c, len, dir };
            if (canPlace(placed, p)) setPlaced([...placed, p]);
          }}
          cellClass={(r, c) => (used.has(r * BS_SIZE + c) ? 'bg-slate-400' : 'bg-sky-900 hover:bg-sky-700')}
          cell={() => null}
        />
        <div className="flex gap-2">
          <button type="button" className="btn-ghost" disabled={busy} onClick={() => act({ type: 'random' })}>
            Posicionar aleatoriamente
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={busy || placed.length !== BS_FLEET.length}
            onClick={() => act({ type: 'place', ships: placed })}
          >
            Confirmar frota
          </button>
        </div>
        <ErrorText error={error} />
      </div>
    );
  }

  const myShipCells = new Set(v.myShips.flatMap((s) => s.cells));
  const canFire = isMyTurn && v.phase === 'battle' && v.turn === v.me;
  const need = v.shotsThisTurn;
  const fire = (cells: number[]) => act({ type: 'fire', cells });

  return (
    <div className="flex w-full flex-col items-center gap-2.5">
      <p className="text-center text-sm text-cream-300">
        {canFire
          ? need > 1
            ? `Escolha ${need} alvos (${aim.length}/${need})`
            : 'Escolha um alvo no mar inimigo'
          : v.phase === 'battle'
            ? 'Vez do oponente…'
            : ''}
        {v.enemySunk.length > 0 && ` · Afundados: ${v.enemySunk.map((l) => BS_SHIP_NAMES[l]).join(', ')}`}
      </p>
      <div className="grid w-full gap-2.5 md:grid-cols-2">
        <div className="flex flex-col items-center gap-1">
          <h3 className="text-sm text-cream-200">Mar inimigo</h3>
          <SquareGrid
            rows={BS_SIZE}
            cols={BS_SIZE}
            maxWidth="24rem"
            onCell={(r, c) => {
              const i = r * BS_SIZE + c;
              if (!canFire || v.outgoing[i]) return;
              if (need <= 1) fire([i]);
              else setAim(aim.includes(i) || aim.length < need ? toggle(aim, i) : aim);
            }}
            disabled={(r, c) => !canFire || busy || !!v.outgoing[r * BS_SIZE + c]}
            cellClass={(r, c) => {
              const m = v.outgoing[r * BS_SIZE + c];
              const sel = aim.includes(r * BS_SIZE + c);
              return `text-xs ${m === 'sunk' ? 'bg-rose-900' : m === 'hit' ? 'bg-orange-700' : 'bg-sky-900'} ${
                sel ? 'ring-2 ring-inset ring-brass-400' : canFire && !m ? 'hover:bg-sky-700' : ''
              }`;
            }}
            cell={(r, c) => {
              const m = v.outgoing[r * BS_SIZE + c];
              return m ? MARK[m] : null;
            }}
          />
          {need > 1 && canFire && (
            <button type="button" className="btn-primary" disabled={busy || aim.length !== need} onClick={() => fire(aim)}>
              Disparar salva
            </button>
          )}
        </div>
        <div className="flex flex-col items-center gap-1">
          <h3 className="text-sm text-cream-200">Sua frota</h3>
          <SquareGrid
            rows={BS_SIZE}
            cols={BS_SIZE}
            maxWidth="24rem"
            cellClass={(r, c) => {
              const i = r * BS_SIZE + c;
              const last = v.lastShots && v.lastShots.by !== v.me && v.lastShots.cells.includes(i);
              return `text-xs ${myShipCells.has(i) ? 'bg-slate-400' : 'bg-sky-950'} ${last ? 'ring-2 ring-inset ring-clay-400' : ''}`;
            }}
            cell={(r, c) => {
              const m = v.incoming[r * BS_SIZE + c];
              return m ? MARK[m] : null;
            }}
          />
        </div>
      </div>
      <ErrorText error={error} />
    </div>
  );
}
