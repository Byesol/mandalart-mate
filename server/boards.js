import crypto from 'node:crypto';
import {HttpError} from './auth.js';

// Cloud copy of a signed-in user's boards. The board collection is stored as one JSON string in
// Firestore (photos replaced by "cloud:<sha256>"); the photos themselves live in Cloud Storage.
export const boardPhotoLimit = 1_000_000;
const maxCollection = 900_000;
const hashPattern = /^[a-f0-9]{64}$/;
export const boardPhotoKey = (user, hash) => 'board-photos/' + encodeURIComponent(user) + '/' + hash + '.jpg';
const localGoal = /^(?:core|[0-7]:(?:main|[0-7]))$/;
const blocks = [0, 1, 2, 3, 5, 6, 7, 8];
const titleOf = goal => goal.text.trim() || (goal.photo ? '사진 기록' : '');

// Every written goal of a board with its id on that board ("core", "2:main", "2:5").
function goalsOf(board) {
  return [['core', board.core], ...board.goals.flatMap((group, index) => [[index + ':main', group.main],
    ...group.actions.map((goal, slot) => [index + ':' + slot, goal])])].filter(([, goal]) => titleOf(goal));
}
const fullId = (board, id) => (board.key ? board.key + '/' : '') + id;

// What mates can see: everything except hidden boards and hidden goals. A hidden goal's title must not leak as an area or board name.
export function publicBoards(doc) {
  if (!doc.exists) return [];
  const times = JSON.parse(doc.get('times') ?? '{}');
  return JSON.parse(doc.get('data')).boards.flatMap((board, index) => {
    const {theme = 'pastel', hidden = false, hiddenGoals = []} = board.settings ?? {};
    if (hidden) return [];
    const secret = new Set(hiddenGoals);
    const shown = (id, goal, fallback) => (!secret.has(id) && titleOf(goal)) || fallback;
    const title = shown('core', board.core, '만다라트 ' + (index + 1));
    const goals = goalsOf(board).filter(([id]) => !secret.has(id)).map(([id, goal]) => {
      const group = id === 'core' ? null : Number(id[0]);
      return {id: fullId(board, id), title: titleOf(goal), board: title, tint: group === null ? 4 : blocks[group],
        area: group === null ? '중심 목표' : id.endsWith(':main') ? '영역 목표' : shown(group + ':main', board.goals[group].main, '실행 목표'),
        doneAt: goal.doneAt || null, hash: hashPattern.exec(goal.photo?.slice(6) ?? '')?.[0] ?? null,
        updatedAt: times[fullId(board, id)] ?? doc.get('updatedAt')};
    });
    return goals.length ? [{key: board.key ?? '', title, theme, goals}] : [];
  });
}

// When each goal last changed. Moving a goal to another cell is not a change.
function changeTimes(previous, boards, now) {
  const mark = goal => JSON.stringify([goal.text, goal.doneAt || null, goal.photo || null]);
  const known = previous?.exists ? JSON.parse(previous.get('times') ?? '{}') : {};
  const old = new Map((previous?.exists ? JSON.parse(previous.get('data')).boards : []).map(board => [board.key ?? '', goalsOf(board)
    .map(([id, goal]) => ({id, mark: mark(goal), time: known[fullId(board, id)] ?? previous.get('updatedAt')}))]));
  return Object.fromEntries(boards.flatMap(board => goalsOf(board).map(([id, goal]) => {
    const same = (old.get(board.key ?? '') ?? []).filter(item => item.mark === mark(goal));
    return [fullId(board, id), (same.find(item => item.id === id) ?? same[0])?.time ?? now];
  })));
}

function validateCollection(collection) {
  if (!collection || collection.version !== 2 || !Array.isArray(collection.boards) ||
      collection.boards.length < 1 || collection.boards.length > 30) {
    throw new HttpError(400, '만다라트 데이터를 확인해 주세요.');
  }
  const hashes = new Set();
  const check = goal => {
    if (!goal || typeof goal !== 'object' || typeof goal.text !== 'string' || goal.text.length > 200) throw new HttpError(400, '만다라트 데이터를 확인해 주세요.');
    if (goal.photo === null || goal.photo === undefined) return;
    const match = typeof goal.photo === 'string' && /^cloud:([a-f0-9]{64})$/.exec(goal.photo);
    if (!match) throw new HttpError(400, '사진은 먼저 업로드해 주세요.');
    hashes.add(match[1]);
  };
  for (const board of collection.boards) {
    const {settings} = board ?? {};
    if (settings !== undefined && (!settings || !/^[a-z]{1,20}$/.test(settings.theme) || typeof settings.hidden !== 'boolean' ||
        !Array.isArray(settings.hiddenGoals) || settings.hiddenGoals.length > 73 || !settings.hiddenGoals.every(id => localGoal.test(id)))) {
      throw new HttpError(400, '만다라트 데이터를 확인해 주세요.');
    }
    if (!board || board.version !== 1 || !Array.isArray(board.goals) || board.goals.length !== 8) throw new HttpError(400, '만다라트 데이터를 확인해 주세요.');
    check(board.core);
    for (const group of board.goals) {
      if (!group || !Array.isArray(group.actions) || group.actions.length !== 8) throw new HttpError(400, '만다라트 데이터를 확인해 주세요.');
      check(group.main);
      group.actions.forEach(check);
    }
  }
  return hashes;
}

export function createBoards(db, bucket) {
  const boards = db.collection('boards');

  async function get(user) {
    const doc = await boards.doc(user).get();
    if (!doc.exists) return {exists: false, rev: 0};
    return {exists: true, rev: doc.get('rev'), updatedAt: doc.get('updatedAt'), collection: JSON.parse(doc.get('data'))};
  }

  async function save(user, data) {
    const hashes = validateCollection(data.collection);
    const pack = list => {
      const json = JSON.stringify({version: 2, active: Number.isInteger(data.collection.active) ? data.collection.active : 0, boards: list});
      if (json.length > maxCollection) throw new HttpError(413, '만다라트가 너무 커요.');
      return json;
    };
    pack(data.collection.boards);
    const ref = boards.doc(user);
    const now = new Date().toISOString();
    const result = await db.runTransaction(async tx => {
      const current = await tx.get(ref);
      const rev = current.exists ? current.get('rev') : 0;
      if (data.force !== true && data.baseRev !== rev) {
        return {conflict: true, rev, updatedAt: current.exists ? current.get('updatedAt') : null};
      }
      // App versions before 1.2 drop the settings; without this, saving from one would show hidden goals to mates again.
      const saved = new Map((current.exists ? JSON.parse(current.get('data')).boards : []).map(board => [board.key ?? '', board.settings]));
      const list = data.collection.boards.map(board => ({...board, settings: board.settings ?? saved.get(board.key ?? '')}));
      tx.set(ref, {data: pack(list), rev: rev + 1, updatedAt: now, photos: [...hashes], times: JSON.stringify(changeTimes(current, list, now))});
      return {conflict: false, rev: rev + 1, updatedAt: now};
    });
    if (result.conflict) {
      const error = new HttpError(409, '다른 기기에서 만다라트가 바뀌었어요.');
      error.detail = result;
      throw error;
    }
    if (result.rev % 25 === 0) void cleanupPhotos(user, hashes).catch(() => {});
    return result;
  }

  async function cleanupPhotos(user, keep) {
    const [files] = await bucket.getFiles({prefix: 'board-photos/' + encodeURIComponent(user) + '/'});
    await Promise.all(files.filter(file => !keep.has(file.name.split('/').pop().replace('.jpg', ''))).map(file => file.delete().catch(() => {})));
  }

  async function putPhoto(user, data) {
    const {hash, data: image} = data;
    if (typeof hash !== 'string' || !hashPattern.test(hash) || typeof image !== 'string' || image.length > boardPhotoLimit ||
        !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) {
      throw new HttpError(400, 'JPG 사진만 저장할 수 있어요.');
    }
    const bytes = Buffer.from(image.slice(image.indexOf(',') + 1), 'base64');
    if (crypto.createHash('sha256').update(bytes).digest('hex') !== hash) throw new HttpError(400, '사진이 손상되었어요.');
    const file = bucket.file(boardPhotoKey(user, hash));
    const [exists] = await file.exists();
    if (!exists) await file.save(bytes, {contentType: 'image/jpeg', resumable: false});
  }

  async function getPhoto(user, hash) {
    if (typeof hash !== 'string' || !hashPattern.test(hash)) throw new HttpError(404, '사진을 찾을 수 없어요.');
    try {
      const [bytes] = await bucket.file(boardPhotoKey(user, hash)).download();
      return bytes;
    } catch (error) {
      if (error.code === 404) throw new HttpError(404, '사진을 찾을 수 없어요.');
      throw error;
    }
  }

  async function deleteAll(user) {
    await boards.doc(user).delete().catch(() => {});
    await bucket.deleteFiles({prefix: 'board-photos/' + encodeURIComponent(user) + '/'});
  }

  return {get, save, putPhoto, getPhoto, deleteAll};
}
