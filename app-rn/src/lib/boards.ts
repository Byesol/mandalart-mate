import {readCollection, writeCollection} from './disk';
import {newBoardKey} from './hash.ts';
import * as M from './model.ts';
import type {Board, Goal} from './model.ts';
import {createStore, useStore} from './store.ts';

type Listener = (previous: Board[], next: Board[], fromCloud: boolean) => void;
const store = createStore<{loaded: boolean; boards: Board[]; active: number}>({loaded: false, boards: [M.createBoard()], active: 0});
const listeners = new Set<Listener>();
let queue: Promise<unknown> = Promise.resolve();

export const getBoards = store.get;
export const useBoards = () => useStore(store);
export function useBoard() {
  const {boards, active} = useBoards();
  return boards[active];
}
export function onBoardsChanged(listener: Listener) { listeners.add(listener); }

export async function loadBoards() {
  try {
    const saved = M.normalizeCollection(await readCollection(), newBoardKey);
    if (saved) store.set({boards: saved.boards, active: saved.active});
  } finally {
    store.set({loaded: true});
  }
}

// Changes run one at a time on the latest boards, and show only after they are safely stored.
export function changeBoards(change: (boards: Board[], active: number) => {boards: Board[]; active: number} | null, fromCloud = false): Promise<void> {
  const task = queue.then(async () => {
    const previous = store.get();
    const next = change(previous.boards, previous.active);
    if (!next) return;
    await writeCollection({version: 2, active: next.active, boards: next.boards});
    store.set(next);
    for (const listener of listeners) listener(previous.boards, next.boards, fromCloud);
  });
  queue = task.catch(() => {});
  return task;
}

// The board is named by key so an edit still reaches the right board if another one was selected meanwhile.
export function saveGoal(boardKey: string, id: string, change: (goal: Goal) => Goal) {
  return changeBoards((boards, active) => {
    const index = boards.findIndex(board => board.key === boardKey);
    const entry = index >= 0 ? M.locate(boards[index], id) : null;
    if (!entry) return null;
    return {active, boards: boards.map((board, position) => (position === index ? M.withGoal(board, id, change(entry.goal)) : board))};
  });
}

export const selectBoard = (index: number) => changeBoards((boards, active) => (boards[index] && index !== active ? {boards, active: index} : null));
export const maxBoards = 30;
export const addBoard = () => changeBoards(boards => (boards.length >= maxBoards ? null :
  {boards: [...boards, M.createBoard(newBoardKey())], active: boards.length}));
export const deleteBoard = (key: string) => changeBoards((boards, active) => {
  const index = boards.findIndex(board => board.key === key);
  if (index < 0 || boards.length < 2) return null;
  const next = boards.filter(board => board.key !== key);
  return {boards: next, active: Math.min(active > index ? active - 1 : active, next.length - 1)};
});

// Replaces everything with the cloud copy, unless the boards changed since `expected` was read.
export async function replaceBoards(next: {boards: Board[]; active: number}, expected: Board[]) {
  let applied = false;
  await changeBoards(boards => {
    if (boards !== expected) return null;
    applied = true;
    return next;
  }, true);
  return applied;
}
