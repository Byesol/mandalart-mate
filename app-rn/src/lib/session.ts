// Sign-in through the server's OAuth broker, then a Firebase session whose ID token authorizes the mates API.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import {initializeApp} from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import type {Auth, Persistence, User} from 'firebase/auth';
import {readCallback} from './auth-callback.ts';
import {authCallback, firebaseConfig, siteUrl} from './config.ts';
import {createPkce} from './hash.ts';
import {createStore} from './store.ts';

export type Provider = 'apple' | 'google';
export type Session = {ready: boolean; pending: boolean; error: string; user: string | null};
export const session = createStore<Session>({ready: false, pending: false, error: '', user: null});

const attemptKey = 'mm-login-attempt';
const attemptTimeout = 15 * 60 * 1000;
// Exported by the React Native build of firebase/auth but missing from its public types.
const {getReactNativePersistence} = FirebaseAuth as unknown as {getReactNativePersistence: (storage: unknown) => Persistence};
let auth: Auth | undefined;
let completing = false;

export async function startSession() {
  try {
    auth = FirebaseAuth.initializeAuth(initializeApp(firebaseConfig), {persistence: getReactNativePersistence(AsyncStorage)});
    await auth.authStateReady();
    session.set({user: auth.currentUser?.uid ?? null, ready: true});
    FirebaseAuth.onAuthStateChanged(auth, (next: User | null) => {
      if ((next?.uid ?? null) !== session.get().user) session.set({user: next?.uid ?? null});
    });
    // Android may restart the app while the browser is open; the callback then arrives as a normal link.
    Linking.addEventListener('url', ({url}) => void complete(url));
    const launch = await Linking.getInitialURL();
    if (launch) await complete(launch);
  } catch {
    session.set({ready: true, error: '로그인 상태를 불러오지 못했어요. 앱을 다시 열어 주세요.'});
  }
}

async function complete(url: string) {
  const result = readCallback(url);
  if (!result || completing || !auth) return;
  completing = true;
  try {
    const attempt = JSON.parse(await SecureStore.getItemAsync(attemptKey) ?? 'null');
    if (!attempt?.verifier || Date.now() - attempt.at > attemptTimeout) return;
    await SecureStore.deleteItemAsync(attemptKey);
    if ('error' in result) {
      session.set({error: '로그인이 취소되었거나 연결할 수 없어요.'});
      return;
    }
    const response = await fetch(siteUrl + '/auth/token', {
      method: 'POST', headers: {'Content-Type': 'application/json'}, credentials: 'omit',
      body: JSON.stringify({code: result.code, verifier: attempt.verifier})
    });
    const data = await response.json();
    if (!response.ok || typeof data?.token !== 'string') throw new Error('No token');
    const {user} = await FirebaseAuth.signInWithCustomToken(auth, data.token);
    session.set({user: user.uid, error: ''});
  } catch {
    session.set({error: '로그인을 완료하지 못했어요. 다시 시도해 주세요.'});
  } finally {
    completing = false;
    session.set({pending: false});
  }
}

export async function signIn(provider: Provider) {
  if (!auth || session.get().pending || completing) return;
  session.set({pending: true, error: ''});
  try {
    const {verifier, challenge} = await createPkce();
    await SecureStore.setItemAsync(attemptKey, JSON.stringify({verifier, at: Date.now()}),
      {keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY});
    const url = siteUrl + '/auth/start?' + new URLSearchParams({provider, challenge});
    const result = await WebBrowser.openAuthSessionAsync(url, authCallback);
    if (result.type === 'success') await complete(result.url);
  } catch {
    session.set({error: '로그인 화면을 열지 못했어요. 다시 시도해 주세요.'});
  } finally {
    if (!completing) session.set({pending: false});
  }
}

export async function signOut() {
  if (!auth) return;
  try {
    await FirebaseAuth.signOut(auth);
  } catch {
    throw new Error('로그아웃하지 못했어요. 다시 시도해 주세요.');
  }
  session.set({user: null, error: ''});
}

export async function authorizedFetch(route: string, init: RequestInit, owner: string | null): Promise<Response> {
  const current = auth?.currentUser;
  if (!current) throw new Error('메이트를 보려면 로그인해 주세요.');
  if (current.uid !== owner) throw new Error('로그인 계정이 변경되었어요.');
  const token = await current.getIdToken();
  const response = await fetch(siteUrl + '/api/mates/' + route, {
    ...init, credentials: 'omit', headers: {...init.headers as Record<string, string>, Authorization: 'Bearer ' + token}
  });
  if (session.get().user !== owner) throw new Error('로그인 계정이 변경되었어요.');
  return response;
}
