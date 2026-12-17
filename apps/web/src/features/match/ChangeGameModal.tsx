import {
  GAME_CATALOG,
  type GameCatalogEntry,
  getCatalogEntry,
  type Room,
  type RoomConfig,
  seatChoices,
} from '@jogos/shared';
import { useState } from 'react';
import { Modal } from '../../components/Modal';
import { preloadGame } from '../../games/registry';
import { api } from '../../lib/api';
import { upsertRoom } from '../../lib/sync';
import { showToast } from '../../lib/toast';
import { defaultConfig, RoomConfigFields } from '../store/RoomConfigForm';

/**
 * Escolher outro jogo para a sala.
 *  - `waiting`: sala aguardando jogadores (só quem criou) → troca direto.
 *  - `rematch`: partida encerrada → convida todos para continuar no jogo escolhido.
 */
export function ChangeGameModal(props: { room: Room; purpose: 'waiting' | 'rematch'; onClose: () => void }) {
  const { room, purpose, onClose } = props;
  const n = room.players.length;
  const fits = (g: GameCatalogEntry) =>
    g.available && (purpose === 'rematch' ? seatChoices(g).includes(n) : seatChoices(g).some((s) => s >= n));
  const games = GAME_CATALOG.filter(fits);
  const [game, setGame] = useState<GameCatalogEntry | null>(null);
  const [config, setConfig] = useState<RoomConfig | null>(null);
  const [busy, setBusy] = useState(false);

  const roomCfg: Partial<RoomConfig> = { mode: room.mode, turnTimeoutSec: room.turnTimeoutSec, variant: room.variant };
  const pick = (g: GameCatalogEntry) => {
    preloadGame(g.id);
    setGame(g);
    const ok = seatChoices(g).filter((s) => s >= n);
    const seats = purpose === 'rematch' ? n : ok.includes(room.maxPlayers) ? room.maxPlayers : ok[0];
    const prev = g.id === room.gameId ? roomCfg : { mode: room.mode, turnTimeoutSec: room.turnTimeoutSec };
    setConfig(defaultConfig(g, prev, seats));
  };

  const submit = async () => {
    if (!config) return;
    setBusy(true);
    try {
      const updated =
        purpose === 'waiting'
          ? await api.updateConfig(room.id, config)
          : await api.rematch(room.id, { config: { ...config, seats: undefined } });
      await upsertRoom(updated, { force: true });
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  if (!game || !config) {
    return (
      <Modal title="Trocar de jogo" onClose={onClose}>
        <p className="mb-2 text-xs text-cream-300">
          {purpose === 'rematch'
            ? `Jogos para ${n} jogadores. Os outros recebem o convite e precisam aceitar.`
            : 'A sala continua com o mesmo link de convite.'}
        </p>
        <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {games.map((g) => (
            <li key={g.id}>
              <button
                type="button"
                onClick={() => pick(g)}
                className={`flex w-full items-center gap-2 rounded-xl border px-2 py-1.5 text-left text-sm hover:border-brass-500 ${
                  g.id === room.gameId ? 'border-brass-500/60 bg-brass-500/10' : 'border-felt-700 bg-felt-950/40'
                }`}
              >
                <span className="text-xl" aria-hidden>
                  {g.emoji}
                </span>
                <span className="min-w-0 truncate text-cream-100">{g.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    );
  }

  return (
    <Modal title={`${game.emoji} ${game.name}`} onClose={onClose}>
      <button type="button" className="btn-ghost -mt-2 mb-2 text-sm" onClick={() => setGame(null)}>
        ← Escolher outro jogo
      </button>
      <RoomConfigFields
        game={game}
        value={config}
        onChange={setConfig}
        fixedSeats={purpose === 'rematch' ? n : undefined}
        minSeats={n}
      />
      <button type="button" className="btn-primary mt-3 w-full" disabled={busy} onClick={submit}>
        {busy ? 'Enviando…' : purpose === 'rematch' ? 'Convidar para jogar' : 'Trocar jogo da sala'}
      </button>
    </Modal>
  );
}

/** Rótulo curto de uma configuração: "Lig 4 · Clássico · online · 1 min". */
export function configSummary(cfg: Omit<RoomConfig, 'seats'>, timeLabel: (s: number) => string): string {
  const g = getCatalogEntry(cfg.gameId);
  const v = g.variants.length > 1 ? g.variants.find((x) => x.id === cfg.variant)?.name : null;
  return [v, cfg.mode === 'sync' ? 'online' : 'por turno', `limite ${timeLabel(cfg.turnTimeoutSec)} por jogada`]
    .filter(Boolean)
    .join(' · ');
}
