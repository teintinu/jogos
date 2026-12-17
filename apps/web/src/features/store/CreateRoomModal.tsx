import type { GameCatalogEntry } from '@jogos/shared';
import { useState } from 'react';
import { Modal } from '../../components/Modal';
import { preloadGame } from '../../games/registry';
import { api } from '../../lib/api';
import { matchHref, navigate } from '../../lib/router';
import { upsertRoom } from '../../lib/sync';
import { defaultConfig, RoomConfigFields } from './RoomConfigForm';

export function CreateRoomModal({
  game,
  onClose,
}: {
  game: GameCatalogEntry;
  onClose: () => void;
}) {
  const [config, setConfig] = useState(() => defaultConfig(game));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async () => {
    setBusy(true);
    setError(null);
    preloadGame(game.id); // começa a baixar o chunk do jogo em paralelo
    try {
      const room = await api.createRoom(config);
      await upsertRoom(room);
      onClose();
      navigate(matchHref(room.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`${config.seats === 1 ? 'Novo jogo' : 'Nova sala'} — ${game.name}`}
      onClose={onClose}
    >
      <RoomConfigFields game={game} value={config} onChange={setConfig} />
      {error && <p className="mt-2 text-sm text-clay-400">{error}</p>}
      <button type="button" className="btn-primary mt-3 w-full" disabled={busy} onClick={create}>
        {busy ? 'Preparando…' : config.seats === 1 ? 'Jogar sozinho' : 'Criar sala e convidar'}
      </button>
    </Modal>
  );
}
