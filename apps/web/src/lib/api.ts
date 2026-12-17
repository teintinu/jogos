import type {
  ChatMessage,
  MoveRecord,
  PlayerPublic,
  RegisterPlayerResponse,
  Room,
  RoomConfig,
  SubmitMoveBody,
} from '@jogos/shared';

/** Base da API. Em dev/produção o front e a API compartilham origem (proxy do Vite/nginx). */
export const API_BASE = import.meta.env.VITE_API_BASE ?? '/api';

let authToken: string | null = null;
export function setAuthToken(token: string | null) {
  authToken = token;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Erro de rede (offline) — distinto de erro HTTP. */
export function isNetworkError(err: unknown): boolean {
  return err instanceof TypeError;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (authToken) headers.authorization = `Bearer ${authToken}`;
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : undefined;
  if (!res.ok) {
    const msg = (data && (data.error ?? data.message)) || res.statusText;
    throw new ApiError(res.status, typeof msg === 'string' ? msg : JSON.stringify(msg));
  }
  return data as T;
}

export const api = {
  config: () => request<{ pushEnabled: boolean; vapidPublicKey: string | null }>('GET', '/config'),

  register: (name: string) => request<RegisterPlayerResponse>('POST', '/players', { name }),
  me: () => request<PlayerPublic>('GET', '/players/me'),
  rename: (name: string) => request<PlayerPublic>('PATCH', '/players/me', { name }),

  listRooms: () => request<Room[]>('GET', '/rooms'),
  createRoom: (cfg: RoomConfig) => request<Room>('POST', '/rooms', cfg),
  getRoom: (id: string) => request<Room>('GET', `/rooms/${id}`),
  joinRoom: (id: string) => request<Room>('POST', `/rooms/${id}/join`),
  resign: (id: string) => request<Room>('POST', `/rooms/${id}/resign`),
  claimTimeout: (id: string) => request<Room>('POST', `/rooms/${id}/claim-timeout`),
  proposeTimeout: (id: string, seconds: number | null) =>
    request<Room>('POST', `/rooms/${id}/timeout`, { seconds }),
  /** Continuar jogando: `{config}` convida (mesmo jogo ou outro), `{accept}` aceita/recusa. */
  rematch: (id: string, body: { accept?: boolean; config?: RoomConfig } = {}) =>
    request<Room>('POST', `/rooms/${id}/rematch`, body),
  /** Troca o jogo de uma sala que ainda aguarda jogadores (só quem criou). */
  updateConfig: (id: string, cfg: RoomConfig) => request<Room>('PATCH', `/rooms/${id}/config`, cfg),

  listMoves: (id: string, since = 0) =>
    request<MoveRecord[]>('GET', `/rooms/${id}/moves?since=${since}`),
  submitMove: (id: string, body: SubmitMoveBody) =>
    request<{ room: Room; move: MoveRecord }>('POST', `/rooms/${id}/moves`, body),

  hiddenView: <V>(id: string) => request<V>('GET', `/rooms/${id}/hidden/view`),
  hiddenAction: <V>(id: string, action: unknown) =>
    request<{ room: Room; view: V }>('POST', `/rooms/${id}/hidden/action`, { action }),

  listChat: (id: string, since = 0) => request<ChatMessage[]>('GET', `/rooms/${id}/chat?since=${since}`),
  postChat: (id: string, text: string) => request<ChatMessage>('POST', `/rooms/${id}/chat`, { text }),

  pushSubscribe: (sub: PushSubscriptionJSON) => request('POST', '/push/subscribe', sub),
};

/** URL de WebSocket relativa à origem atual. */
export function wsUrl(path: string): string {
  const base = API_BASE.startsWith('http')
    ? API_BASE.replace(/^http/, 'ws')
    : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${API_BASE}`;
  const sep = path.includes('?') ? '&' : '?';
  return `${base}${path}${sep}token=${encodeURIComponent(authToken ?? '')}`;
}
