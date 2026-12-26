// Pure helpers for goals shared between mates. Public ids look like "0:3" or "abcd1234/0:3" (board key first).
import * as M from './model.ts';
import type {Board} from './model.ts';

export type Friend = {code: string; name: string; status: 'accepted' | 'pending'; outgoing: 0 | 1; createdAt: string | null; acceptedAt: string | null;
  boards?: {key: string; title: string; theme: string}[]}; // missing when that mate still uses a version before 1.2
export type Post = {code: string; name: string; id: string; title: string; area: string; board: string | null; tint: number;
  doneAt: string | null; updatedAt: string; hasPhoto: 0 | 1; cheer: string | null};
export type Received = {code: string; name: string; id: string; title: string; cheer: string; cheerAt: string | null};
export type MateState = {profile: {code: string; name: string; handle: boolean}; connections: Friend[]; posts: Post[]; received: Received[]};

export const keyOf = (id: string) => (id.includes('/') ? id.slice(0, id.indexOf('/')) : '');
export const localId = (id: string) => (id.includes('/') ? id.slice(id.indexOf('/') + 1) : id);
export const isAction = (id: string) => /^(?:[a-z0-9]{8}\/)?[0-7]:[0-7]$/.test(id);
export const recency = (post: Post) => post.doneAt || post.updatedAt || '';
export const byRecency = (a: Post, b: Post) => recency(b).localeCompare(recency(a));

// What counts as news. The 64 numbers a log board starts with only do once they are ticked off.
export const isNews = (post: Post) => isAction(post.id) && (Boolean(post.doneAt) || post.hasPhoto === 1 || !/^\d{1,2}$/.test(post.title));

export function boardFromPosts(posts: Post[], theme?: string): Board {
  let board = M.createBoard();
  board.settings.theme = M.themeName(theme);
  for (const post of posts) board = M.withGoal(board, localId(post.id), {text: post.title, doneAt: post.doneAt || null, photo: null});
  return board;
}

// A mate's shared posts grouped into boards, in that mate's own order when known.
export function mateBoards(posts: Post[], known: Friend['boards'] = []) {
  const place = (key: string) => (known.length ? known.findIndex(board => board.key === key) : key ? 1 : 0);
  const byKey = new Map<string, Post[]>();
  for (const post of posts) byKey.set(keyOf(post.id), [...(byKey.get(keyOf(post.id)) ?? []), post]);
  return [...byKey].sort(([a], [b]) => place(a) - place(b)).map(([key, items]) => ({
    key, posts: items, theme: known.find(board => board.key === key)?.theme,
    title: items.find(post => localId(post.id) === 'core')?.title || items.find(post => post.board)?.board || '만다라트'
  }));
}

export function stats(posts: Post[]) {
  const actions = posts.filter(post => isAction(post.id));
  return {total: actions.length, done: actions.filter(post => post.doneAt).length};
}

// The bell: requests to answer first, then what happened, newest first.
export type Alert = {kind: 'like'; time: string; item: Received} | {kind: 'joined'; time: string; friend: Friend} | {kind: 'done'; time: string; post: Post};
export function alertsOf(data: MateState): Alert[] {
  return [
    ...data.received.flatMap(item => (item.cheerAt ? [{kind: 'like' as const, time: item.cheerAt, item}] : [])),
    ...data.connections.flatMap(friend => (friend.status === 'accepted' && friend.acceptedAt ? [{kind: 'joined' as const, time: friend.acceptedAt, friend}] : [])),
    ...data.posts.flatMap(post => (post.doneAt && isAction(post.id) ? [{kind: 'done' as const, time: post.doneAt, post}] : []))
  ].sort((a, b) => b.time.localeCompare(a.time)).slice(0, 30);
}

export function unreadCount(data: MateState | null, seen: string) {
  if (!data) return 0;
  return data.connections.filter(friend => friend.status === 'pending' && !friend.outgoing).length +
    data.received.filter(item => item.cheerAt && item.cheerAt > seen).length +
    data.connections.filter(friend => friend.status === 'accepted' && friend.outgoing && friend.acceptedAt && friend.acceptedAt > seen).length;
}

// Same rule as server/mates.js. The nickname is the id mates search for.
export const handleRule = '한글, 영문, 숫자, 밑줄(_)로 2~15자';
export const validHandle = (value: string) => /^[가-힣A-Za-z0-9][가-힣A-Za-z0-9_]{1,14}$/.test(value.trim().normalize('NFC'));
