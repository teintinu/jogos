import { useSyncExternalStore } from 'react';

/** Roteamento por hash — sem dependências, funciona em qualquer hospedagem estática. */
export type Route =
  | { name: 'dashboard' }
  | { name: 'store' }
  | { name: 'match'; roomId: string };

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '') || '/';
  const match = path.match(/^\/match\/([\w-]+)/);
  if (match?.[1]) return { name: 'match', roomId: match[1] };
  if (path.startsWith('/store')) return { name: 'store' };
  return { name: 'dashboard' };
}

export function navigate(path: string) {
  location.hash = path;
}

export const matchHref = (roomId: string) => `#/match/${roomId}`;
export const inviteUrl = (roomId: string) => `${location.origin}/${matchHref(roomId)}`;

export function useRoute(): Route {
  const hash = useSyncExternalStore(
    (cb) => {
      window.addEventListener('hashchange', cb);
      return () => window.removeEventListener('hashchange', cb);
    },
    () => location.hash,
  );
  return parseRoute(hash);
}
