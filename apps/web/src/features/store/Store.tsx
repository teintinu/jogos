import {
  CATEGORY_LABEL,
  GAME_CATALOG,
  type GameCatalogEntry,
  type GameCategory,
} from '@jogos/shared';
import { useState } from 'react';
import { CreateRoomModal } from './CreateRoomModal';

const ORDER: GameCategory[] = ['puzzle', 'tabuleiro', 'cartas', 'dados', 'palavras', 'social'];

/** Aba 2: vitrine lida do catálogo estático (packages/shared/src/catalog.ts). */
export function Store() {
  const [selected, setSelected] = useState<GameCatalogEntry | null>(null);
  const [filter, setFilter] = useState<GameCategory | 'todos'>('todos');

  const groups = ORDER.filter((c) => filter === 'todos' || filter === c).map((c) => ({
    category: c,
    games: GAME_CATALOG.filter((g) => g.category === c).sort(
      (a, b) => Number(b.available) - Number(a.available),
    ),
  }));

  return (
    <>
      <div
        className="-mx-2 mb-2 flex gap-1.5 overflow-x-auto px-2 [scrollbar-width:none]"
        role="tablist"
        aria-label="Categorias"
      >
        {(['todos', ...ORDER] as const).map((c) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={filter === c}
            onClick={() => setFilter(c)}
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-sm transition ${
              filter === c
                ? 'bg-brass-500 text-felt-950'
                : 'bg-felt-800 text-cream-200 hover:bg-felt-700'
            }`}
          >
            {c === 'todos' ? 'Todos' : CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {groups.map(({ category, games }) => (
          <section key={category}>
            <h2 className="mb-1.5 font-display text-base text-cream-100">
              {CATEGORY_LABEL[category]}
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {games.map((g) => (
                <li key={g.id}>
                  <GameCard game={g} onSelect={() => setSelected(g)} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {selected && <CreateRoomModal game={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

function GameCard({ game: g, onSelect }: { game: GameCatalogEntry; onSelect: () => void }) {
  const players =
    g.seatOptions?.join(' ou ') ??
    (g.minPlayers === g.maxPlayers ? `${g.minPlayers}` : `${g.minPlayers}–${g.maxPlayers}`);
  return (
    <button
      type="button"
      disabled={!g.available}
      onClick={onSelect}
      className="group flex h-full w-full gap-2.5 rounded-2xl border border-felt-700 bg-felt-900 p-2.5 text-left transition enabled:hover:border-brass-500/60 enabled:hover:bg-felt-800 disabled:opacity-50"
    >
      <span className="text-3xl transition group-enabled:group-hover:scale-110" aria-hidden>
        {g.emoji}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center justify-between gap-2">
          <span className="font-display text-base text-cream-50">{g.name}</span>
          {!g.available && (
            <span className="rounded-full bg-felt-800 px-2 py-0.5 text-xs text-cream-300">
              em breve
            </span>
          )}
        </span>
        <span className="text-sm text-cream-300">{g.description}</span>
        <span className="mt-auto pt-1 text-xs text-cream-300/70">
          {players} jogadores{g.teams ? ' (duplas com 4)' : ''} ·{' '}
          {g.modes.map((m) => (m === 'sync' ? 'online' : 'por turno')).join(' / ')}
        </span>
      </span>
    </button>
  );
}
