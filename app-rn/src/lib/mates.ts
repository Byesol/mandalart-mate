import AsyncStorage from '@react-native-async-storage/async-storage';
import {AppState} from 'react-native';
import {api, apiPhoto} from './api.ts';
import {getBoards, onBoardsChanged} from './boards.ts';
import {cloud} from './cloud.ts';
import {filled} from './model.ts';
import {session, signOut} from './session';
import {changedIds, ownEntries, snapshot, unreadCount} from './social.ts';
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

const pendingKey = (owner: string) => 'mandalart-mate-pending-social-' + owner;
const seenKey = (owner: string) => 'mandalart-mate-alerts-seen-' + owner;
let account: string | null = null;
let pending = new Set<string>();
let loading: Promise<void> | null = null;
let flushing = false;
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

export async function shareGoals(code: string, ids: Set<string>, allowPhoto: boolean) {
  const chosen = ownEntries(getBoards().boards).filter(entry => ids.has(entry.fullId));
  if (allowPhoto) {
    for (const entry of chosen) if (entry.goal.photo) await api('photo', {body: {id: entry.fullId, data: entry.goal.photo}});
  }
  await mateAction('sharing', {code, goals: chosen.map(entry => ({...snapshot(entry, allowPhoto), allowPhoto}))});
}

export async function deleteAccount() {
  const owner = account;
  await api('account', {method: 'DELETE'});
  if (owner) await AsyncStorage.multiRemove([pendingKey(owner), seenKey(owner)]).catch(() => {});
  pending = new Set();
  cloud.forget();
  await signOut().catch(() => {});
}

// Keeps goals that are already shared up to date on the server. Ids stay queued until they are sent.
async function flush() {
  if (!account || flushing || !pending.size) return;
  flushing = true;
  const owner = account;
  const queue = pending;
  try {
    if (!store.get().data) await loadMates();
    while (owner === account && queue.size) {
      const data = store.get().data;
      if (!data) return;
      const id = queue.values().next().value!;
      const shared = data.selected.filter(item => item.id === id);
      if (shared.length) {
        const entry = ownEntries(getBoards().boards).find(item => item.fullId === id);
        // Removed first so an edit made while this one is being sent is queued again.
        queue.delete(id);
        try {
          if (entry && filled(entry.goal)) {
            const allowPhoto = shared.some(item => item.allowPhoto);
            if (allowPhoto && entry.goal.photo) await api('photo', {body: {id, data: entry.goal.photo}, owner});
            await api('goal', {body: {goal: snapshot(entry, allowPhoto)}, owner});
          } else {
            await api('goal', {body: {id}, owner});
          }
        } catch (error) {
          queue.add(id);
          throw error;
        }
      } else {
        queue.delete(id);
      }
      savePending(owner, queue);
    }
  } catch {
    // Retried after the next change, when the app returns to the foreground, or at the next start.
  } finally {
    flushing = false;
    if (owner !== account) void flush();
  }
}

function savePending(owner: string, queue: Set<string>) {
  AsyncStorage.setItem(pendingKey(owner), JSON.stringify([...queue])).catch(() => {});
}

async function switchAccount(next: string | null) {
  account = next;
  loading = null;
  pending = new Set();
  photos.clear();
  store.set({data: null, error: '', seen: ''});
  if (!next) return;
  const [queue, seen] = await Promise.all([AsyncStorage.getItem(pendingKey(next)), AsyncStorage.getItem(seenKey(next))]).catch(() => [null, null]);
  if (account !== next) return;
  try { for (const id of JSON.parse(queue ?? '[]')) pending.add(id); } catch {}
  store.set({seen: seen ?? ''});
  await loadMates();
  void flush();
}

export function startMates() {
  session.subscribe(() => { if (session.get().user !== account) void switchAccount(session.get().user); });
  onBoardsChanged((previous, next) => {
    if (!account) return;
    for (const id of changedIds(previous, next)) pending.add(id);
    savePending(account, pending);
    void flush();
  });
  AppState.addEventListener('change', state => {
    if (state !== 'active') return;
    void loadMates().then(flush);
  });
  void switchAccount(session.get().user);
}
