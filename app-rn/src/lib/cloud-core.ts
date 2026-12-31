// Cloud backup sync. Everything device-specific is passed in so this can be tested against the real server code.
import {isJpeg} from './base64.ts';
import * as M from './model.ts';
import type {Board, Collection} from './model.ts';

export type CloudMeta = {uid?: string; rev?: number; dirty?: boolean; seq?: number; editedAt?: number; syncedAt?: string; photos?: string[]};
export type CloudStatus = {running: boolean; failed: boolean; dirty: boolean; syncedAt: string | null};
type Remote = {exists: boolean; rev: number; updatedAt?: string; collection?: Collection};
export type CloudDeps = {
  user: () => string | null;
  call: (route: string, body?: object) => Promise<any>;
  photo: (hash: string) => Promise<string | null>; // null only when the server says it does not exist
  hash: (dataUrl: string) => Promise<string>;
  newKey: () => string;
  boards: () => {boards: Board[]; active: number};
  replaceBoards: (next: {boards: Board[]; active: number}, expected: Board[]) => Promise<boolean>;
  readMeta: () => Promise<CloudMeta>;
  writeMeta: (meta: CloudMeta) => void;
  askConflict: (switched: boolean) => Promise<'remote' | 'device' | null>;
  notify: (message: string) => void;
  onStatus: (status: CloudStatus) => void;
};

export function createCloud(deps: CloudDeps) {
  let meta: CloudMeta = {};
  let ready = false;
  let running: Promise<void> | null = null;
  let again = false;
  let failed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function status() {
    const mine = Boolean(meta.uid) && meta.uid === deps.user();
    deps.onStatus({running: Boolean(running), failed, dirty: Boolean(meta.dirty), syncedAt: mine ? meta.syncedAt ?? null : null});
  }
  function save(next: CloudMeta) {
    meta = next;
    deps.writeMeta(meta);
  }

  async function toCloud(): Promise<Collection> {
    const {boards, active} = deps.boards();
    const uploaded = new Set(meta.photos ?? []);
    const names = new Map<string, string>();
    for (const photo of M.photosOf(boards)) {
      if (!isJpeg(photo)) continue;
      const hash = await deps.hash(photo);
      if (!uploaded.has(hash)) {
        await deps.call('backupphoto', {hash, data: photo});
        uploaded.add(hash);
        save({...meta, photos: [...uploaded].slice(-500)});
      }
      names.set(photo, 'cloud:' + hash);
    }
    return {version: 2, active, boards: M.mapPhotos(boards, photo => names.get(photo) ?? null)};
  }

  async function fromCloud(value: unknown): Promise<Collection> {
    const collection = M.normalizeCollection(value, deps.newKey);
    if (!collection) throw new Error('Unreadable cloud boards');
    const local = new Map<string, string>();
    for (const photo of M.photosOf(deps.boards().boards)) if (isJpeg(photo)) local.set(await deps.hash(photo), photo);
    const photos = new Map<string, string | null>();
    for (const name of M.photosOf(collection.boards)) {
      const hash = /^cloud:([a-f0-9]{64})$/.exec(name)?.[1];
      // A failed download throws and is retried later; saving without the photo would erase it from the backup.
      photos.set(name, hash ? local.get(hash) ?? await deps.photo(hash) : null);
    }
    return {...collection, boards: M.mapPhotos(collection.boards, name => photos.get(name) ?? null)};
  }

  async function applyRemote(remote: Remote) {
    const expected = deps.boards().boards;
    const collection = await fromCloud(remote.collection);
    // The user edited while photos were downloading: keep the edit and compare again.
    if (!await deps.replaceBoards({boards: collection.boards, active: collection.active}, expected)) {
      again = true;
      return false;
    }
    save({...meta, rev: remote.rev, dirty: false});
    return true;
  }

  async function push(force: boolean, baseRev: number) {
    const seq = meta.seq ?? 0;
    try {
      const result = await deps.call('backup', {collection: await toCloud(), baseRev, force});
      save({...meta, rev: result.rev, dirty: (meta.seq ?? 0) !== seq});
      if (meta.dirty) again = true;
    } catch (error: any) {
      if (error.status !== 409) throw error;
      again = true;
    }
  }

  const isEmpty = () => deps.boards().boards.every(board => !M.populatedGoals(board).length);

  async function firstSync(uid: string) {
    // The boards here belong to the account that synced them last, so they never move to another account unasked.
    const switched = Boolean(meta.uid);
    const remote: Remote = await deps.call('backup');
    if (deps.user() !== uid) return;
    const fresh: CloudMeta = {uid, rev: 0, dirty: false, seq: 0, photos: []};
    if (!remote.exists && !switched) {
      save(fresh);
      if (!isEmpty()) await push(true, 0);
      return;
    }
    const wasEmpty = isEmpty();
    // Another account's boards are safe in its own cloud, unless some changes never got there.
    const choice = wasEmpty || (switched && !meta.dirty) ? 'remote' : await deps.askConflict(switched);
    if (!choice || deps.user() !== uid) return;
    if (choice === 'remote') {
      if (remote.exists) {
        if (!await applyRemote(remote)) return;
      } else if (!await deps.replaceBoards({boards: [M.createBoard(deps.newKey())], active: 0}, deps.boards().boards)) {
        again = true;
        return;
      }
      save({...fresh, rev: remote.exists ? remote.rev : 0});
      if (remote.exists) deps.notify(wasEmpty ? '클라우드에 저장된 만다라트를 불러왔어요.' : switched ? '이 계정의 만다라트를 불러왔어요.' : '클라우드 만다라트를 불러왔어요.');
      else if (!wasEmpty) deps.notify('새 계정이라 빈 만다라트로 시작해요.');
    } else {
      save({...fresh, dirty: true});
      await push(true, remote.exists ? remote.rev : 0);
      deps.notify('이 기기의 만다라트를 클라우드에 저장했어요.');
    }
  }

  async function regularSync() {
    const remote: Remote = await deps.call('backup');
    if (!remote.exists) {
      save({...meta, photos: []});
      return push(false, 0);
    }
    if (remote.rev !== meta.rev) {
      if (!meta.dirty || Date.parse(remote.updatedAt!) > (meta.editedAt ?? 0)) return void await applyRemote(remote);
      return push(true, remote.rev);
    }
    if (meta.dirty) await push(false, remote.rev);
  }

  function sync(): Promise<void> {
    const uid = deps.user();
    if (!ready || !uid) return Promise.resolve();
    if (running) {
      again = true;
      return running;
    }
    clearTimeout(timer);
    running = (async () => {
      try {
        if (meta.uid !== uid) await firstSync(uid);
        else await regularSync();
        if (meta.uid === uid && !again) save({...meta, syncedAt: new Date().toISOString()});
        failed = false;
      } catch {
        failed = true;
      }
    })().finally(() => {
      running = null;
      if (again) {
        again = false;
        schedule(800);
      }
      status();
    });
    status();
    return running;
  }

  function schedule(delay = 1500) {
    clearTimeout(timer);
    timer = setTimeout(() => void sync(), delay);
  }

  return {
    sync,
    status,
    failed: () => failed,
    async start() {
      meta = await deps.readMeta();
      ready = true;
      await sync();
    },
    changed() {
      save({...meta, dirty: true, seq: (meta.seq ?? 0) + 1, editedAt: Date.now()});
      if (deps.user() && meta.uid === deps.user()) schedule();
      status();
    },
    forget() { save({}); status(); }
  };
}
