import crypto from 'node:crypto';
import {HttpError} from './auth.js';

// Cloud copy of a signed-in user's boards. The board collection is stored as one JSON string in
// Firestore (photos replaced by "cloud:<sha256>"); the photos themselves live in Cloud Storage.
export const boardPhotoLimit = 1_000_000;
const maxCollection = 900_000;
const hashPattern = /^[a-f0-9]{64}$/;
const photoKey = (user, hash) => 'board-photos/' + encodeURIComponent(user) + '/' + hash + '.jpg';

function validateCollection(collection) {
  if (!collection || collection.version !== 2 || !Array.isArray(collection.boards) ||
      collection.boards.length < 1 || collection.boards.length > 30) {
    throw new HttpError(400, '목표판 데이터를 확인해 주세요.');
  }
  const hashes = new Set();
  const check = goal => {
    if (!goal || typeof goal !== 'object' || typeof goal.text !== 'string' || goal.text.length > 200) throw new HttpError(400, '목표판 데이터를 확인해 주세요.');
    if (goal.photo === null || goal.photo === undefined) return;
    const match = typeof goal.photo === 'string' && /^cloud:([a-f0-9]{64})$/.exec(goal.photo);
    if (!match) throw new HttpError(400, '사진은 먼저 업로드해 주세요.');
    hashes.add(match[1]);
  };
  for (const board of collection.boards) {
    if (!board || board.version !== 1 || !Array.isArray(board.goals) || board.goals.length !== 8) throw new HttpError(400, '목표판 데이터를 확인해 주세요.');
    check(board.core);
    for (const group of board.goals) {
      if (!group || !Array.isArray(group.actions) || group.actions.length !== 8) throw new HttpError(400, '목표판 데이터를 확인해 주세요.');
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
    const json = JSON.stringify({version: 2, active: Number.isInteger(data.collection.active) ? data.collection.active : 0, boards: data.collection.boards});
    if (json.length > maxCollection) throw new HttpError(413, '목표판이 너무 커요.');
    const ref = boards.doc(user);
    const now = new Date().toISOString();
    const result = await db.runTransaction(async tx => {
      const current = await tx.get(ref);
      const rev = current.exists ? current.get('rev') : 0;
      if (data.force !== true && data.baseRev !== rev) {
        return {conflict: true, rev, updatedAt: current.exists ? current.get('updatedAt') : null};
      }
      tx.set(ref, {data: json, rev: rev + 1, updatedAt: now, photos: [...hashes]});
      return {conflict: false, rev: rev + 1, updatedAt: now};
    });
    if (result.conflict) {
      const error = new HttpError(409, '다른 기기에서 목표판이 바뀌었어요.');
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
    const file = bucket.file(photoKey(user, hash));
    const [exists] = await file.exists();
    if (!exists) await file.save(bytes, {contentType: 'image/jpeg', resumable: false});
  }

  async function getPhoto(user, hash) {
    if (typeof hash !== 'string' || !hashPattern.test(hash)) throw new HttpError(404, '사진을 찾을 수 없어요.');
    try {
      const [bytes] = await bucket.file(photoKey(user, hash)).download();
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
