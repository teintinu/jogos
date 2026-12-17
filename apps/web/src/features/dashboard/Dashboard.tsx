import { getCatalogEntry, isWinner } from '@jogos/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { TurnCountdown, useNow } from '../../components/Countdown';
import { db, type LocalMatch } from '../../db';
import { matchHref } from '../../lib/router';

/** Aba 1: lista reativa alimentada pelo IndexedDB. */
export function Dashboard(props: { meId: string }) {
  const matches = useLiveQuery(() => db.matches.orderBy('updatedAt').reverse().toArray(), [], []);
  const now = useNow(1000);

  const yourTurn = matches.filter((m) => m.viewStatus === 'YOUR_TURN');
  const waiting = matches.filter(
    (m) => m.viewStatus === 'OPPONENT_TURN' || m.viewStatus === 'WAITING_PLAYERS',
  );
  const history = matches.filter((m) => m.viewStatus === 'FINISHED');

  if (!matches.length) {
    return (
      <div className="mt-8 text-center text-cream-300">
        <p className="text-5xl" aria-hidden>
          🃏
        </p>
        <p className="mt-4">Nenhuma partida ainda.</p>
        <a href="#/store" className="btn-primary mt-6 inline-block">
          Escolher um jogo na Loja
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-6 pt-1">
      <Section title="Sua vez" accent matches={yourTurn} meId={props.meId} now={now} empty="Nada esperando por você." />
      <Section title="Turno do oponente" matches={waiting} meId={props.meId} now={now} empty="Nenhuma partida aguardando." />
      <Section title="Histórico" matches={history} meId={props.meId} now={now} empty="Nenhuma partida finalizada." />
    </div>
  );
}

function Section(props: {
  title: string;
  matches: LocalMatch[];
  meId: string;
  now: number;
  empty: string;
  accent?: boolean;
}) {
  return (
    <section>
      <h2 className="mb-2.5 flex items-center gap-2 font-display text-lg text-cream-100">
        {props.title}
        <span
          className={`rounded-full px-2 text-sm ${props.accent && props.matches.length ? 'bg-brass-500 text-felt-950' : 'bg-felt-800 text-cream-300'}`}
        >
          {props.matches.length}
        </span>
      </h2>
      {props.matches.length === 0 ? (
        <p className="text-sm text-cream-300/60">{props.empty}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {props.matches.map((m) => (
            <MatchCard key={m.roomId} match={m} meId={props.meId} now={props.now} />
          ))}
        </ul>
      )}
    </section>
  );
}

function MatchCard({ match, meId, now }: { match: LocalMatch; meId: string; now: number }) {
  const game = getCatalogEntry(match.gameId);
  const { room } = match;
  const active = room.activePlayerIds ?? [];
  const variant = game.variants.length > 1 ? game.variants.find((v) => v.id === room.variant)?.name : null;
  let status: string;
  const invite = room.status === 'finished' ? room.rematchProposal : null;
  const inviteGame = invite ? getCatalogEntry(invite.config.gameId) : null;
  switch (match.viewStatus) {
    case 'YOUR_TURN':
      status =
        invite && inviteGame
          ? `${room.players.find((p) => p.id === invite.by)?.name ?? 'Alguém'} convidou para jogar ${inviteGame.emoji} ${inviteGame.name}`
          : 'Sua vez';
      break;
    case 'OPPONENT_TURN':
      status = `Vez de ${room.players
        .filter((p) => active.includes(p.id))
        .map((p) => p.name)
        .join(', ') || 'oponente'}`;
      break;
    case 'WAITING_PLAYERS':
      status = `Aguardando jogadores (${room.players.length}/${room.maxPlayers})`;
      break;
    default:
      status = isWinner(room, meId)
        ? '🏆 Vitória'
        : room.winnerId || room.winnerIds?.length
          ? 'Derrota'
          : 'Empate';
      if (room.finishReason === 'timeout') status += ' (tempo)';
      if (room.finishReason === 'resign') status += ' (desistência)';
      if (invite && inviteGame) status += ` · convite para ${inviteGame.name} enviado`;
  }
  const remaining = room.status === 'active' && room.turnDeadline ? room.turnDeadline - now : null;

  return (
    <li>
      <a
        href={matchHref(room.id)}
        className={`flex flex-col gap-2 rounded-2xl border p-3.5 transition hover:bg-felt-800 ${
          match.viewStatus === 'YOUR_TURN' ? 'border-brass-500/60 bg-felt-800/70' : 'border-felt-700 bg-felt-900'
        }`}
      >
        <span className="flex items-start gap-3">
          <span className="text-3xl leading-none" aria-hidden>
            {game.emoji}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 font-semibold text-cream-50">
              <span className="truncate">{game.name}</span>
              {match.unread === 1 && <span className="size-2 shrink-0 rounded-full bg-clay-400" aria-label="novidade" />}
            </span>
            <span className="block truncate text-xs text-cream-300">
              {variant ? `${variant} · ` : ''}
              {room.mode === 'sync' ? 'online' : 'por turno'}
              {(room.matchNumber ?? 1) > 1 ? ` · partida ${room.matchNumber}` : ''}
            </span>
          </span>
          {remaining !== null && <TurnCountdown remaining={remaining} total={room.turnTimeoutSec * 1000} mine={match.viewStatus === 'YOUR_TURN'} />}
        </span>

        <span className="flex flex-wrap gap-1.5">
          {room.players.map((p) => {
            const isActive = room.status === 'active' && active.includes(p.id);
            const won = room.status === 'finished' && isWinner(room, p.id);
            return (
              <span
                key={p.id}
                className={`rounded-full px-2 py-0.5 text-xs ${
                  isActive ? 'bg-brass-500/25 text-brass-400 ring-1 ring-brass-500/60' : 'bg-felt-950/60 text-cream-200'
                }`}
              >
                {isActive && '▶ '}
                {won && '🏆 '}
                {p.id === meId ? `${p.name} (você)` : p.name}
              </span>
            );
          })}
          {room.status === 'waiting' &&
            Array.from({ length: room.maxPlayers - room.players.length }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: vagas anônimas
              <span key={i} className="rounded-full border border-dashed border-felt-600 px-2 py-0.5 text-xs text-cream-300/60">
                vaga
              </span>
            ))}
        </span>

        <span className={`text-sm ${match.viewStatus === 'YOUR_TURN' ? 'font-medium text-brass-400' : 'text-cream-300'}`}>
          {status}
        </span>
      </a>
    </li>
  );
}
