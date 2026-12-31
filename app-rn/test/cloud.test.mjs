// Runs the sync logic of two devices against the real server backup code.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {createBoards} from '../../server/boards.js';
import {createCloud} from '../src/lib/cloud-core.ts';
import * as M from '../src/lib/model.ts';
import {createFakeCloud} from '../tools/fake-cloud.mjs';

const photo = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 1, 2, 3]).toString('base64');
const goal = (text, image = null) => ({text, doneAt: null, photo: image});

function setup() {
  const cloud = createFakeCloud();
  return {...cloud, server: createBoards(cloud.db, cloud.bucket)};
}

function device(world, {answer = null, meta = {}, uid = 'user'} = {}) {
  const state = {boards: [M.createBoard()], active: 0, meta, uid, offline: false, photoFails: false, asked: 0, onPhoto: null, answer, status: null};
  const cloud = createCloud({
    user: () => state.uid,
    call: async (route, body) => {
      if (state.offline) throw new Error('offline');
      if (route === 'backupphoto') return world.server.putPhoto(state.uid, body);
      // The wire carries JSON.
      return JSON.parse(JSON.stringify(body ? await world.server.save(state.uid, body) : await world.server.get(state.uid)));
    },
    photo: async hash => {
      await state.onPhoto?.();
      if (state.photoFails) throw new Error('offline');
      try {
        return 'data:image/jpeg;base64,' + (await world.server.getPhoto(state.uid, hash)).toString('base64');
      } catch (error) {
        if (error.status === 404) return null;
        throw error;
      }
    },
    hash: async dataUrl => createHash('sha256').update(Buffer.from(dataUrl.split(',')[1], 'base64')).digest('hex'),
    newKey: () => 'abcd1234',
    boards: () => state,
    replaceBoards: async (next, expected) => {
      if (state.boards !== expected) return false;
      Object.assign(state, next);
      return true;
    },
    readMeta: async () => state.meta,
    writeMeta: next => { state.meta = next; },
    askConflict: async () => { state.asked++; return state.answer; },
    notify: () => {},
    onStatus: status => { state.status = status; }
  });
  return {state, cloud, text: id => M.locate(state.boards[0], id).goal,
    edit(id, value) { state.boards = [M.withGoal(state.boards[0], id, value), ...state.boards.slice(1)]; cloud.changed(); }};
}
// Pending sync timers must not keep the test process open.
const realTimeout = globalThis.setTimeout;
globalThis.setTimeout = (...args) => { const timer = realTimeout(...args); timer.unref?.(); return timer; };

test('first upload, then a new empty device restores boards and photos without asking', async () => {
  const world = setup();
  const a = device(world);
  a.edit('0:0', goal('러닝', photo));
  await a.cloud.start();
  assert.equal(a.state.status.dirty, false);
  assert.equal(world.files.size, 1);
  assert.match(JSON.stringify((await world.server.get('user')).collection), /cloud:[a-f0-9]{64}/);

  const b = device(world);
  await b.cloud.start();
  assert.equal(b.state.asked, 0);
  assert.deepEqual(b.text('0:0'), goal('러닝', photo));
});

test('changes flow both ways', async () => {
  const world = setup();
  const a = device(world);
  await a.cloud.start();
  a.edit('core', goal('하나'));
  await a.cloud.sync();
  const b = device(world);
  await b.cloud.start();
  b.edit('core', goal('둘'));
  await b.cloud.sync();
  await a.cloud.sync();
  assert.equal(a.text('core').text, '둘');
});

test('conflict on first sign-in: ask, and dismissing changes nothing', async () => {
  const world = setup();
  const a = device(world);
  a.edit('core', goal('클라우드'));
  await a.cloud.start();
  const rev = (await world.server.get('user')).rev;

  const dismissed = device(world);
  dismissed.edit('core', goal('기기'));
  await dismissed.cloud.start();
  assert.equal(dismissed.state.asked, 1);
  assert.equal(dismissed.text('core').text, '기기');
  assert.equal((await world.server.get('user')).rev, rev);

  dismissed.state.answer = 'remote';
  await dismissed.cloud.sync();
  assert.equal(dismissed.text('core').text, '클라우드');

  const c = device(world, {answer: 'device'});
  c.edit('core', goal('이 기기'));
  await c.cloud.start();
  assert.equal((await world.server.get('user')).collection.boards[0].core.text, '이 기기');
});

test('offline edits are kept and uploaded later; the latest edit wins', async () => {
  const world = setup();
  const a = device(world);
  a.edit('core', goal('처음'));
  await a.cloud.start();
  a.state.offline = true;
  a.edit('core', goal('오프라인'));
  await a.cloud.sync();
  assert.equal(a.cloud.failed(), true);
  assert.equal(a.state.meta.dirty, true);
  a.state.offline = false;
  await a.cloud.sync();
  assert.equal((await world.server.get('user')).collection.boards[0].core.text, '오프라인');
});

test('a failed photo download never erases the photo', async () => {
  const world = setup();
  const a = device(world);
  a.edit('0:0', goal('러닝', photo));
  await a.cloud.start();
  const b = device(world);
  b.state.photoFails = true;
  await b.cloud.start();
  assert.equal(b.cloud.failed(), true);
  assert.equal(b.text('0:0').text, '');
  b.state.photoFails = false;
  await b.cloud.sync();
  assert.equal(b.text('0:0').photo, photo);
});

test('an edit made during a download is not overwritten', async () => {
  const world = setup();
  const a = device(world);
  a.edit('0:0', goal('러닝', photo));
  await a.cloud.start();
  const b = device(world);
  b.state.onPhoto = () => { b.state.onPhoto = null; b.edit('core', goal('방금 쓴 목표')); };
  await b.cloud.start();
  assert.equal(b.text('core').text, '방금 쓴 목표');
});

test('after the account is deleted, signing in again uploads photos again', async () => {
  const world = setup();
  const a = device(world);
  a.edit('0:0', goal('러닝', photo));
  await a.cloud.start();
  await world.server.deleteAll('user');
  assert.equal(world.files.size, 0);
  a.cloud.forget();
  await a.cloud.sync();
  assert.equal(world.files.size, 1);
});

test('switching accounts never carries boards over', async () => {
  const world = setup();
  const a = device(world, {uid: 'mine'});
  a.edit('0:0', goal('러닝', photo));
  await a.cloud.start();
  a.state.uid = null;
  await a.cloud.sync();
  assert.equal(a.text('0:0').text, '러닝'); // signed out: still on the device

  a.state.uid = 'other';
  await a.cloud.sync();
  assert.equal(a.state.asked, 0);
  assert.equal(a.text('0:0').text, '');
  assert.equal((await world.server.get('other')).exists, false);
  a.edit('core', goal('다른 사람'));
  await a.cloud.sync();

  a.state.uid = 'mine';
  await a.cloud.sync();
  assert.equal(a.state.asked, 0);
  assert.deepEqual(a.text('0:0'), goal('러닝', photo));
  assert.equal(a.text('core').text, '');
  a.state.uid = 'other';
  await a.cloud.sync();
  assert.equal(a.text('core').text, '다른 사람');
});

test('switching accounts with unsaved changes asks first', async () => {
  const world = setup();
  const a = device(world, {uid: 'mine'});
  a.edit('core', goal('저장됨'));
  await a.cloud.start();
  a.state.uid = null;
  a.edit('core', goal('저장 안 됨'));
  a.state.uid = 'other';
  await a.cloud.sync();
  assert.equal(a.state.asked, 1);
  assert.equal(a.text('core').text, '저장 안 됨');
  assert.equal((await world.server.get('other')).exists, false);
  a.state.uid = 'mine';
  await a.cloud.sync();
  assert.equal((await world.server.get('mine')).collection.boards[0].core.text, '저장 안 됨');
});
