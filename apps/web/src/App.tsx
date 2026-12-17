import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { FloatingChat } from './components/ChatPanel';
import { HEADER_ACTIONS_ID, HEADER_TITLE_ID } from './components/HeaderSlot';
import { db } from './db';
import { Dashboard } from './features/dashboard/Dashboard';
import { MatchScreen } from './features/match/MatchScreen';
import { Onboarding } from './features/onboarding/Onboarding';
import { Store } from './features/store/Store';
import { setAuthToken } from './lib/api';
import { setChatPlayer } from './lib/chat';
import { useProfile } from './lib/identity';
import { enablePush, useDashboardSocket } from './lib/notifications';
import { useRoute } from './lib/router';
import { startBackgroundSync } from './lib/sync';
import { dismissToast, showToast, useToasts } from './lib/toast';

export function App() {
  const profile = useProfile();
  const route = useRoute();
  const ready = !!profile;

  useEffect(() => {
    if (profile) {
      setAuthToken(profile.token);
      setChatPlayer(profile.player.id);
    }
  }, [profile]);
  useEffect(() => (ready ? startBackgroundSync() : undefined), [ready]);
  const socket = useDashboardSocket(ready);

  const yourTurnCount = useLiveQuery(() => db.matches.where('viewStatus').equals('YOUR_TURN').count(), [], 0);
  useEffect(() => {
    document.title = yourTurnCount ? `(${yourTurnCount}) Jogos` : 'Jogos';
  }, [yourTurnCount]);

  if (profile === null) return null; // carregando IndexedDB
  if (!profile) return <Onboarding />;

  const inMatch = route.name === 'match';

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-2 pb-32 sm:px-4">
      {/* Header único: na partida, a tela do jogo injeta título, status e ações aqui. */}
      <header className="sticky top-0 z-30 -mx-2 mb-2 flex min-h-11 items-center gap-2 border-b border-felt-700/60 bg-felt-900/95 px-2 py-1 backdrop-blur sm:-mx-4 sm:px-4">
        {inMatch ? (
          <a href="#/" className="rounded-lg px-1.5 py-1 text-lg text-cream-200 hover:bg-felt-800" aria-label="Voltar às partidas">
            ←
          </a>
        ) : (
          <a href="#/" className="font-display text-lg text-cream-50">
            🎲 Jogos
          </a>
        )}
        <div id={HEADER_TITLE_ID} className="flex min-w-0 flex-1 items-center gap-2" />
        <div id={HEADER_ACTIONS_ID} className="flex shrink-0 items-center gap-1" />
        <span
          title={`Notificações: ${socket}`}
          className={`size-2 shrink-0 rounded-full ${socket === 'open' ? 'bg-emerald-400' : 'bg-zinc-500'}`}
        />
        {!inMatch && (
          <>
            <span className="truncate text-sm text-cream-300">{profile.player.name}</span>
            {!profile.pushEnabled && <PushButton />}
          </>
        )}
      </header>

      {route.name === 'match' ? (
        <MatchScreen roomId={route.roomId} me={profile.player} />
      ) : route.name === 'store' ? (
        <Store />
      ) : (
        <Dashboard meId={profile.player.id} />
      )}

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-felt-700 bg-felt-950/95 backdrop-blur">
        <div className="mx-auto grid max-w-3xl grid-cols-2">
          <TabLink href="#/" active={route.name === 'dashboard'} badge={yourTurnCount}>
            Partidas
          </TabLink>
          <TabLink href="#/store" active={route.name === 'store'}>
            Loja de Jogos
          </TabLink>
        </div>
      </nav>

      <FloatingChat roomId={route.name === 'match' ? route.roomId : null} me={profile.player} />
      <Toasts />
    </div>
  );
}

function TabLink(props: { href: string; active: boolean; badge?: number; children: string }) {
  return (
    <a
      href={props.href}
      aria-current={props.active ? 'page' : undefined}
      className={`relative py-2.5 text-center text-sm font-medium transition ${props.active ? 'text-brass-400' : 'text-cream-300 hover:text-cream-100'}`}
    >
      {props.children}
      {!!props.badge && (
        <span className="ml-2 rounded-full bg-brass-500 px-2 text-xs text-felt-950">{props.badge}</span>
      )}
    </a>
  );
}

function PushButton() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="rounded-lg px-1.5 py-1 text-xs text-cream-200 hover:bg-felt-800"
      disabled={busy}
      title="Ativar notificações"
      onClick={async () => {
        setBusy(true);
        showToast(await enablePush().catch((e) => String(e)));
        setBusy(false);
      }}
    >
      🔔
    </button>
  );
}

function Toasts() {
  const toasts = useToasts();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-12 z-50 flex flex-col items-center gap-2 px-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.kind === 'warn' ? 'alert' : 'status'}
          className={`pointer-events-auto flex items-center gap-3 rounded-xl border px-3 py-1.5 text-sm shadow-xl ${
            t.kind === 'warn' ? 'border-clay-400/70 bg-clay-600/90 text-cream-50' : 'border-felt-600 bg-felt-800 text-cream-100'
          }`}
        >
          {t.href ? (
            <a href={t.href} onClick={() => dismissToast(t.id)} className="underline-offset-2 hover:underline">
              {t.text}
            </a>
          ) : (
            t.text
          )}
          <button type="button" onClick={() => dismissToast(t.id)} aria-label="Fechar" className="opacity-60">
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
