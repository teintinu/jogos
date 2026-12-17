import { getCatalogEntry, type Room } from '@jogos/shared';
import { useState } from 'react';
import { api } from '../../lib/api';
import { upsertRoom } from '../../lib/sync';
import { showToast } from '../../lib/toast';
import { ChangeGameModal, configSummary } from './ChangeGameModal';
import { timeLabel } from './MatchHeader';

/**
 * Tela de "continuar a jogar" ao fim da partida.
 *  - Sem convite: "Jogar de novo" (mesmo jogo) ou "Trocar de jogo".
 *  - Com convite: mostra quem convidou, PARA QUAL JOGO e quem já aceitou; Aceitar / Recusar /
 *    Propor outro jogo.
 */
export function ContinuePanel({ room, meId }: { room: Room; meId: string }) {
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState(false);
  const p = room.rematchProposal;

  const send = async (body: { accept?: boolean }) => {
    setBusy(true);
    try {
      await upsertRoom(await api.rematch(room.id, body), { force: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const series = (
    <p className="text-xs text-cream-300">
      Placar da série: {room.players.map((x) => `${x.name} ${room.series?.[x.id] ?? 0}`).join(' · ')}
    </p>
  );

  if (!p) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl border border-felt-700 bg-felt-900 p-2.5 text-center">
        {series}
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" className="btn-primary" disabled={busy} onClick={() => send({ accept: true })}>
            🔁 Jogar de novo
          </button>
          <button type="button" className="btn-ghost" disabled={busy} onClick={() => setPicker(true)}>
            🎲 Trocar de jogo
          </button>
        </div>
        <p className="text-xs text-cream-300/70">Os outros jogadores recebem o convite.</p>
        {picker && <ChangeGameModal room={room} purpose="rematch" onClose={() => setPicker(false)} />}
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col items-center gap-2 rounded-2xl border border-brass-500/60 bg-felt-900 p-2.5 text-center">
        <InviteCard room={room} meId={meId} busy={busy} onAnswer={send} onOther={() => setPicker(true)} />
        {series}
      </div>
      {picker && <ChangeGameModal room={room} purpose="rematch" onClose={() => setPicker(false)} />}
    </>
  );
}

function InviteCard(props: {
  room: Room;
  meId: string;
  busy: boolean;
  onAnswer: (b: { accept: boolean }) => void;
  onOther: () => void;
}) {
  const { room, meId, busy } = props;
  const p = room.rematchProposal;
  if (!p) return null;
  const game = getCatalogEntry(p.config.gameId);
  const by = p.by === meId ? 'Você' : (room.players.find((x) => x.id === p.by)?.name ?? 'Alguém');
  const accepted = p.accepted.includes(meId);
  const sameGame = p.config.gameId === room.gameId;
  const waiting = room.players.filter((x) => !p.accepted.includes(x.id));

  return (
    <div className="flex w-full flex-col items-center gap-2 text-center">
      <p className="text-sm text-cream-200">
        <strong className="text-cream-50">{by}</strong> {p.by === meId ? 'convidou' : 'convida'} todos para{' '}
        {sameGame ? 'jogar de novo' : 'continuar jogando'}:
      </p>
      <div className="flex items-center gap-3 rounded-xl bg-felt-950/60 px-3 py-2">
        <span className="text-4xl" aria-hidden>
          {game.emoji}
        </span>
        <span className="text-left">
          <span className="block font-display text-lg text-cream-50">
            {game.name}
            {!sameGame && <span className="ml-1.5 rounded bg-brass-500/25 px-1.5 text-xs text-brass-400">novo jogo</span>}
          </span>
          <span className="block text-xs text-cream-300">{configSummary(p.config, timeLabel)}</span>
        </span>
      </div>
      <ul className="flex flex-wrap justify-center gap-1">
        {room.players.map((x) => (
          <li
            key={x.id}
            className={`rounded-full px-2 py-0.5 text-xs ${
              p.accepted.includes(x.id) ? 'bg-emerald-500/20 text-emerald-300' : 'bg-felt-950/60 text-cream-300'
            }`}
          >
            {p.accepted.includes(x.id) ? '✓ ' : '… '}
            {x.id === meId ? 'você' : x.name}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-center gap-2">
        {!accepted && (
          <button type="button" className="btn-primary" disabled={busy} onClick={() => props.onAnswer({ accept: true })}>
            Aceitar
          </button>
        )}
        <button type="button" className="btn-ghost" disabled={busy} onClick={() => props.onAnswer({ accept: false })}>
          {p.by === meId ? 'Cancelar convite' : 'Recusar'}
        </button>
        <button type="button" className="btn-ghost" disabled={busy} onClick={props.onOther}>
          🎲 {p.by === meId ? 'Trocar de jogo' : 'Propor outro jogo'}
        </button>
      </div>
      {accepted && waiting.length > 0 && (
        <p className="text-xs text-cream-300">Aguardando {waiting.map((x) => x.name).join(', ')}…</p>
      )}
    </div>
  );
}
