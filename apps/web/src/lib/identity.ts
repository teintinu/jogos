import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Profile } from '../db';
import { api, setAuthToken } from './api';

/** Carrega o perfil salvo e configura o token da API. */
export async function loadProfile(): Promise<Profile | undefined> {
  const p = await db.profile.get('me');
  setAuthToken(p?.token ?? null);
  return p;
}

export async function registerProfile(name: string): Promise<Profile> {
  const { player, token } = await api.register(name);
  const profile: Profile = { key: 'me', player, token };
  await db.profile.put(profile);
  setAuthToken(token);
  return profile;
}

export function useProfile(): Profile | undefined | null {
  // null = carregando; undefined = sem perfil
  return useLiveQuery(async () => (await db.profile.get('me')) ?? undefined, [], null);
}
