import { getCatalogEntry, type PlayerPublic } from '@jogos/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { db } from '../db';
import { closeChat, openChat, sendChat, useChat, useChatUi } from '../lib/chat';
import { matchHref } from '../lib/router';

/** Link que leva a outra sala já com a conversa aberta. */
export const chatHref = (roomId: string) => `${matchHref(roomId)}?chat=1`;

/**
 * Conversa no estilo Messenger: botão flutuante no canto (com contador de não lidas de TODAS as
 * salas) que abre um painel com as mensagens DA SALA ATUAL. Mensagens de outras salas aparecem
 * como links no topo do painel ("ir para a sala" já abre a conversa de lá).
 *
 * Abre fechada ao entrar numa sala, exceto se a URL vier com `?chat=1` (link do painel).
 */
export function FloatingChat(props: { roomId: string | null; me: PlayerPublic }) {
  const { roomId, me } = props;
  const ui = useChatUi();
  const match = useLiveQuery(() => (roomId ? db.matches.get(roomId) : undefined), [roomId]);
  const room = match?.room;
  const member = !!room?.players.some((p) => p.id === me.id);
  const chatRoom = roomId && member ? roomId : null;
  const isOpen = ui.openRoom !== null && ui.openRoom === (chatRoom ?? '__links__');

  // Ao trocar de sala: fecha, a não ser que tenha vindo pelo link com ?chat=1
  useEffect(() => {
    if (roomId && location.hash.includes('chat=1')) {
      openChat(roomId);
      history.replaceState(null, '', matchHref(roomId));
    } else closeChat();
  }, [roomId]);

  // Esc fecha
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeChat();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const others = ui.unread.filter((u) => u.roomId !== chatRoom);
  const badge = ui.total;
  if (!chatRoom && badge === 0 && !isOpen) return null; // fora de uma sala só aparece com novidade

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => openChat(chatRoom ?? '__links__')}
        className="fixed bottom-16 right-3 z-40 flex size-13 items-center justify-center rounded-full bg-brass-500 text-2xl text-felt-950 shadow-2xl ring-2 ring-felt-950/40 transition hover:scale-105 sm:right-6"
        aria-label={badge ? `Conversa — ${badge} mensagens novas` : 'Abrir conversa'}
      >
        💬
        {badge > 0 && (
          <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-clay-600 px-1.5 text-center text-xs font-bold leading-5 text-cream-50 ring-2 ring-felt-950">
            {badge > 99 ? '99+' : badge}
          </span>
        )}
      </button>
    );
  }

  const title = room ? `${getCatalogEntry(room.gameId).emoji} ${getCatalogEntry(room.gameId).name}` : 'Mensagens';
  return (
    <section
      role="dialog"
      aria-label="Conversa"
      className="fixed inset-x-2 bottom-14 z-40 flex h-[min(28rem,65dvh)] flex-col overflow-hidden rounded-2xl border border-felt-600 bg-felt-900 shadow-2xl sm:inset-x-auto sm:right-6 sm:w-80"
    >
      <header className="flex items-center gap-2 border-b border-felt-700 bg-felt-800 px-3 py-2">
        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-cream-50">💬 {chatRoom ? title : 'Mensagens novas'}</span>
        <button type="button" onClick={closeChat} className="rounded-lg px-1.5 text-cream-200 hover:bg-felt-700" aria-label="Fechar conversa" title="Fechar (Esc)">
          ✕
        </button>
      </header>
      {others.length > 0 && <OtherRooms items={others} />}
      {chatRoom && room ? (
        <Conversation roomId={chatRoom} players={room.players} meId={me.id} />
      ) : (
        <p className="m-auto p-3 text-center text-sm text-cream-300">
          {others.length ? 'Toque numa sala acima para ver a conversa.' : 'Nenhuma mensagem nova.'}
        </p>
      )}
    </section>
  );
}

function OtherRooms({ items }: { items: { roomId: string; count: number }[] }) {
  const matches = useLiveQuery(() => db.matches.bulkGet(items.map((i) => i.roomId)), [items.map((i) => i.roomId).join()], []);
  return (
    <ul className="max-h-28 space-y-1 overflow-y-auto border-b border-felt-700 bg-brass-500/10 p-1.5">
      {items.map((u, i) => {
        const r = matches[i]?.room;
        const game = r ? getCatalogEntry(r.gameId) : null;
        return (
          <li key={u.roomId}>
            <a
              href={chatHref(u.roomId)}
              className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs text-cream-100 hover:bg-felt-800"
            >
              <span className="rounded-full bg-clay-600 px-1.5 font-bold text-cream-50">{u.count}</span>
              <span className="min-w-0 flex-1 truncate">
                {u.count === 1 ? 'nova mensagem' : 'novas mensagens'} em {game ? `${game.emoji} ${game.name}` : 'outra sala'}
                {r && <span className="text-cream-300"> · {r.players.map((p) => p.name).join(', ')}</span>}
              </span>
              <span className="text-brass-400">ir →</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function Conversation(props: { roomId: string; players: PlayerPublic[]; meId: string }) {
  const messages = useChat(props.roomId);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const nameOf = (id: string) => props.players.find((p) => p.id === id)?.name ?? '?';

  useEffect(() => inputRef.current?.focus(), []);
  // sempre rola até a última mensagem
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setError(null);
    try {
      await sendChat(props.roomId, t);
      setText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <>
      {/* mensagens em ordem crescente, alinhadas em baixo */}
      <div ref={listRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto p-2">
        <div className="mt-auto space-y-1">
          {messages.length === 0 && <p className="py-4 text-center text-sm text-cream-300/60">Nenhuma mensagem ainda.</p>}
          {messages.map((m, i) => {
            const mine = m.playerId === props.meId;
            const showName = !mine && messages[i - 1]?.playerId !== m.playerId;
            return (
              <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                {showName && <span className="px-2 text-[11px] text-cream-300">{nameOf(m.playerId)}</span>}
                <p
                  title={new Date(m.createdAt).toLocaleString('pt-BR')}
                  className={`max-w-[85%] break-words rounded-2xl px-3 py-1.5 text-sm ${
                    mine ? 'rounded-br-md bg-brass-500 text-felt-950' : 'rounded-bl-md bg-felt-800 text-cream-100'
                  }`}
                >
                  {m.text}
                </p>
              </div>
            );
          })}
        </div>
      </div>
      {error && <p className="px-3 text-xs text-clay-400">{error}</p>}
      <form onSubmit={submit} className="flex gap-1.5 border-t border-felt-700 p-2">
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          placeholder="Escreva uma mensagem…"
          className="input min-w-0 flex-1 py-1.5 text-sm"
        />
        <button type="submit" className="btn-primary px-3 py-1.5 text-sm" disabled={!text.trim()}>
          Enviar
        </button>
      </form>
    </>
  );
}
