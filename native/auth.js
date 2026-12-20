import {App} from '@capacitor/app';
import {Browser} from '@capacitor/browser';
import {SecureStorage, KeychainAccess} from '@aparajita/capacitor-secure-storage';
import {initializeApp} from 'firebase/app';
import {initializeAuth, indexedDBLocalPersistence, onAuthStateChanged, signInWithCustomToken, signOut as firebaseSignOut} from 'firebase/auth';
import {readOAuthCallback} from './oauth-callback.js';

const providers = new Set(['google', 'kakao', 'apple']);
const attemptTimeout = 15 * 60 * 1000;
const attemptKey = 'mm-login-attempt';

function base64url(bytes) {
  let text = '';
  for (const byte of new Uint8Array(bytes)) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function pkce() {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  return {verifier, challenge};
}

export function createNativeAuth(config) {
  const listeners = new Set();
  const configured = Boolean(config);
  let auth;
  let user = null;
  let ready = !configured;
  let pending = false;
  let completing = false;
  let error = '';

  function state() {
    return {configured, ready, pending, error, user: user?.uid ?? null};
  }

  function notify() {
    for (const listener of listeners) listener(state());
  }

  const initialized = configured ? initialize() : Promise.resolve();

  async function initialize() {
    try {
      await SecureStorage.setSynchronize(false);
      await SecureStorage.setDefaultKeychainAccess(KeychainAccess.afterFirstUnlockThisDeviceOnly);
      auth = initializeAuth(initializeApp(config.firebase), {persistence: indexedDBLocalPersistence});
      await auth.authStateReady();
      user = auth.currentUser;
      onAuthStateChanged(auth, next => {
        const changed = (user?.uid ?? null) !== (next?.uid ?? null);
        user = next;
        if (changed && ready) queueMicrotask(notify);
      });
      await App.addListener('appUrlOpen', ({url}) => complete(url));
      await Browser.addListener('browserFinished', () => {
        if (pending && !completing) {
          pending = false;
          notify();
        }
      });
      const launch = await App.getLaunchUrl();
      if (launch?.url) await complete(launch.url);
    } catch {
      error = '로그인 상태를 불러오지 못했어요. 앱을 다시 열어 주세요.';
    } finally {
      ready = true;
      notify();
    }
  }

  async function complete(url) {
    const result = readOAuthCallback(url);
    if (!result || completing || !auth) return;
    completing = true;
    try {
      const attempt = JSON.parse(await SecureStorage.getItem(attemptKey) ?? 'null');
      if (!attempt?.verifier || Date.now() - attempt.at > attemptTimeout) return;
      if (result.error) {
        error = '로그인이 취소되었거나 연결할 수 없어요.';
        return;
      }
      const response = await fetch(config.apiUrl + '/auth/token', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({code: result.code, verifier: attempt.verifier}),
        credentials: 'omit',
        redirect: 'error'
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || typeof data?.token !== 'string') throw new Error();
      user = (await signInWithCustomToken(auth, data.token)).user;
      error = '';
    } catch {
      error = '로그인을 완료하지 못했어요. 다시 시도해 주세요.';
    } finally {
      try { await SecureStorage.removeItem(attemptKey); } catch {}
      try { await Browser.close(); } catch {}
      completing = false;
      pending = false;
      notify();
    }
  }

  async function signIn(provider) {
    await initialized;
    if (!auth || !providers.has(provider) || pending || completing) return;
    error = '';
    pending = true;
    notify();
    try {
      const {verifier, challenge} = await pkce();
      await SecureStorage.setItem(attemptKey, JSON.stringify({verifier, at: Date.now()}));
      const url = new URL(config.apiUrl + '/auth/start');
      url.search = new URLSearchParams({provider, challenge});
      await Browser.open({url: url.href});
    } catch {
      try { await SecureStorage.removeItem(attemptKey); } catch {}
      pending = false;
      error = '로그인 화면을 열지 못했어요. 다시 시도해 주세요.';
      notify();
    }
  }

  async function signOut() {
    if (!auth) return;
    try {
      await firebaseSignOut(auth);
    } catch {
      throw new Error('로그아웃하지 못했어요. 다시 시도해 주세요.');
    }
    user = null;
    error = '';
    notify();
  }

  async function fetchMates(route, init = {}, expectedAccount) {
    if (!/^api\/mates\/[a-z]+(?:\?.*)?$/.test(route)) throw new Error('메이트 API 경로를 확인해 주세요.');
    await initialized;
    const current = auth?.currentUser;
    if (!current) throw new Error('메이트를 보려면 로그인해 주세요.');
    const account = current.uid;
    if (account !== expectedAccount || account !== user?.uid) throw new Error('로그인 계정이 변경되었어요.');
    const headers = new Headers(init.headers);
    headers.set('Authorization', 'Bearer ' + await current.getIdToken());
    const request = await fetch(config.apiUrl + '/' + route, {...init, headers, credentials: 'omit', redirect: 'error'});
    if (user?.uid !== account) throw new Error('로그인 계정이 변경되었어요.');
    return request;
  }

  return {state, signIn, signOut, fetchMates, subscribe: listener => { listeners.add(listener); }};
}
