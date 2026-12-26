import AsyncStorage from '@react-native-async-storage/async-storage';
import {AppState} from 'react-native';
import {api, apiPhoto} from './api.ts';
import {cloud} from './cloud.ts';
import {session, signOut} from './session';
import {unreadCount} from './social.ts';
import type {MateState, Post} from './social.ts';
import {createStore, useStore} from './store.ts';
import {haptic} from './haptic.ts';

type State = {data: MateState | null; error: string; seen: string};
const store = createStore<State>({data: null, error: '', seen: ''});
export const useMates = () => useStore(store);
export const useUnread = () => {
  const {data, seen} = useMates();
  return unreadCount(data, seen);
};

const seenKey = (owner: string) => 'mandalart-mate-alerts-seen-' + owner;
let account: string | null = null;
let loading: Promise<void> | null = null;
const photos = new Map<string, Promise<string>>();

export function loadMates(): Promise<void> {
  if (!account) return Promise.resolve();
  if (loading) return loading;
  const owner = account;
  const task: Promise<void> = api<MateState>('state', {owner}).then(data => {
    if (account === owner) store.set({data, error: ''});
  }, (error: Error) => {
    if (account === owner) store.set({error: error.message});
  }).finally(() => {
    if (loading === task) loading = null;
  });
  loading = task;
  return task;
}

// Sends one change and then refreshes. A load already in flight may hold older data, so wait for it first.
export async function mateAction(route: string, body: object) {
  await api(route, {body});
  await loading;
  await loadMates();
}

export async function markSeen() {
  const owner = account;
  if (!owner || !store.get().data) return;
  const seen = new Date().toISOString();
  await AsyncStorage.setItem(seenKey(owner), seen).catch(() => {});
  setTimeout(() => { if (account === owner) store.set({seen}); }, 1200);
}

export async function toggleLike(post: Post) {
  const paint = (cheer: string | null) => {
    const {data} = store.get();
    if (data) store.set({data: {...data, posts: data.posts.map(item => (item.code === post.code && item.id === post.id ? {...item, cheer} : item))}});
  };
  const cheer = post.cheer ? null : 'heart';
  paint(cheer);
  if (cheer) haptic('light');
  try {
    await api('cheer', {body: {code: post.code, id: post.id, cheer}});
  } catch (error) {
    paint(post.cheer);
    throw error;
  }
}

export function matePhoto(post: Post): Promise<string> {
  const route = 'photo?' + new URLSearchParams({code: post.code, id: post.id, v: post.updatedAt});
  const known = photos.get(route);
  if (known) return known;
  const task = apiPhoto(route);
  photos.set(route, task);
  if (photos.size > 40) photos.delete(photos.keys().next().value!);
  task.catch(() => photos.delete(route));
  return task;
}

export async function deleteAccount() {
  const owner = account;
  await api('account', {method: 'DELETE'});
  if (owner) await AsyncStorage.removeItem(seenKey(owner)).catch(() => {});
  cloud.forget();
  await signOut().catch(() => {});
}

async function switchAccount(next: string | null) {
  account = next;
  loading = null;
  photos.clear();
  store.set({data: null, error: '', seen: ''});
  if (!next) return;
  const seen = await AsyncStorage.getItem(seenKey(next)).catch(() => null);
  if (account !== next) return;
  store.set({seen: seen ?? ''});
  await loadMates();
}

export function startMates() {
  session.subscribe(() => { if (session.get().user !== account) void switchAccount(session.get().user); });
  AppState.addEventListener('change', state => {
    if (state === 'active') void loadMates();
  });
  void switchAccount(session.get().user);
}
