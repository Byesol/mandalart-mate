// Browser preview used during development only: talks to tools/preview-server.mjs with a fake account.
import {createStore} from './store.ts';

export type Provider = 'apple' | 'google';
export type Session = {ready: boolean; pending: boolean; error: string; user: string | null};
export const session = createStore<Session>({ready: false, pending: false, error: '', user: null});
const key = 'mandalart-rn-preview-user';

export async function startSession() { session.set({ready: true, user: localStorage.getItem(key)}); }
export async function signIn(provider: Provider) {
  localStorage.setItem(key, 'preview:' + provider);
  session.set({user: 'preview:' + provider, error: ''});
}
export async function signOut() {
  localStorage.removeItem(key);
  session.set({user: null});
}
export function authorizedFetch(route: string, init: RequestInit, owner: string | null) {
  return fetch('http://localhost:8787/api/mates/' + route, {
    ...init, headers: {...init.headers as Record<string, string>, Authorization: 'Bearer ' + owner}
  });
}
