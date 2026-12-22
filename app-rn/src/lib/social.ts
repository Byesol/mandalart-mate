// Pure helpers for goals shared between mates. Public ids look like "0:3" or "abcd1234/0:3" (board key first).
import * as M from './model.ts';
import type {Board, Entry} from './model.ts';

export type Snapshot = {id: string; title: string; area: string; board: string; tint: number; doneAt: string | null; hasPhoto: boolean};
export type Friend = {code: string; name: string; status: 'accepted' | 'pending'; outgoing: 0 | 1; createdAt: string | null; acceptedAt: string | null};
export type Post = {code: string; name: string; id: string; title: string; area: string; board: string | null; tint: number;
  doneAt: string | null; updatedAt: string; hasPhoto: 0 | 1; cheer: string | null};
export type Received = {code: string; name: string; id: string; title: string; cheer: string; cheerAt: string | null};
export type MateState = {profile: {code: string; name: string}; connections: Friend[];
  selected: {code: string; id: string; allowPhoto: 0 | 1}[]; posts: Post[]; received: Received[]};
export type OwnEntry = Entry & {fullId: string; board: Board; boardTitle: string};

export const keyOf = (id: string) => (id.includes('/') ? id.slice(0, id.indexOf('/')) : '');
export const localId = (id: string) => (id.includes('/') ? id.slice(id.indexOf('/') + 1) : id);
export const fullId = (board: Board, id: string) => (board.key ? board.key + '/' : '') + id;
export const isAction = (id: string) => /^(?:[a-z0-9]{8}\/)?[0-7]:[0-7]$/.test(id);
export const recency = (post: Post) => post.doneAt || post.updatedAt || '';
export const byRecency = (a: Post, b: Post) => recency(b).localeCompare(recency(a));

export function ownEntries(boards: Board[]): OwnEntry[] {
  return boards.flatMap((board, index) => M.populatedGoals(board).map(entry =>
    ({...entry, fullId: fullId(board, entry.id), board, boardTitle: M.boardName(board, index)})));
}

export function snapshot(entry: OwnEntry, allowPhoto: boolean): Snapshot {
  const area = entry.kind === 'action' ? entry.board.goals[entry.groupIndex!].main.text || '실행 목표' :
    entry.kind === 'core' ? '중심 목표' : '영역 목표';
  return {id: entry.fullId, title: M.goalTitle(entry.goal), area, board: entry.boardTitle, tint: M.tintOf(entry),
    doneAt: entry.goal.doneAt, hasPhoto: allowPhoto && Boolean(entry.goal.photo)};
}

// Public ids whose shared copy may be out of date after a change (edited, removed, renamed area or board).
export function changedIds(previous: Board[], next: Board[]): string[] {
  const index = (boards: Board[]) => new Map(ownEntries(boards).map(entry => [entry.fullId, entry]));
  const before = index(previous);
  const after = index(next);
  return [...new Set([...before.keys(), ...after.keys()])].filter(id => {
    const old = before.get(id);
    const current = after.get(id);
    return !old || !current || old.goal.photo !== current.goal.photo ||
      JSON.stringify(snapshot(old, true)) !== JSON.stringify(snapshot(current, true));
  });
}

export function boardFromPosts(posts: Post[]): Board {
  let board = M.createBoard();
  for (const post of posts) board = M.withGoal(board, localId(post.id), {text: post.title, doneAt: post.doneAt || null, photo: null});
  return board;
}

// A mate's shared posts grouped into boards, the original board first.
export function mateBoards(posts: Post[]) {
  const byKey = new Map<string, Post[]>();
  for (const post of posts) byKey.set(keyOf(post.id), [...(byKey.get(keyOf(post.id)) ?? []), post]);
  return [...byKey].sort(([a], [b]) => (a === '' ? -1 : b === '' ? 1 : 0)).map(([key, items]) => ({
    key, posts: items,
    title: items.find(post => localId(post.id) === 'core')?.title || items.find(post => post.board)?.board || '목표판'
  }));
}

export function stats(posts: Post[]) {
  const actions = posts.filter(post => isAction(post.id));
  return {total: actions.length, done: actions.filter(post => post.doneAt).length};
}

export function unreadCount(data: MateState | null, seen: string) {
  if (!data) return 0;
  return data.connections.filter(friend => friend.status === 'pending' && !friend.outgoing).length +
    data.received.filter(item => item.cheerAt && item.cheerAt > seen).length;
}

export const cleanCode = (value: string) => value.trim().replace(/^MT[- ]?/i, '').replace(/[\s-]/g, '').toUpperCase();
