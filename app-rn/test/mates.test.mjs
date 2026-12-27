// Ids and board-level sharing, on the real server code.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {createBoards} from '../../server/boards.js';
import {createMates} from '../../server/mates.js';
import * as M from '../src/lib/model.ts';
import {createFakeCloud} from '../tools/fake-cloud.mjs';

const goal = (text, doneAt = null, photo = null) => ({text, doneAt, photo});
const jpeg = Buffer.from([0xff, 0xd8, 1, 2, 3]);
const hash = createHash('sha256').update(jpeg).digest('hex');
const status = expected => error => error.status === expected;
const fill = (key, values, settings) => {
  const board = Object.entries(values).reduce((next, [id, value]) => M.withGoal(next, id, value), M.createBoard(key));
  return {...board, settings: {...board.settings, ...settings}};
};
const pack = (...boards) => ({version: 2, active: 0, boards});

function setup() {
  const {db, bucket} = createFakeCloud();
  const mates = createMates(db, bucket);
  const boards = createBoards(db, bucket);
  const save = (user, ...list) => boards.save(user, {collection: pack(...list), force: true});
  return {db, mates, boards, save,
    async pair() {
      for (const [user, name] of [['a', '지윤'], ['b', '민수']]) await mates.update(user, 'handle', {name});
      await mates.update('b', 'request', {handle: '지윤'});
      const {connections: [from]} = await mates.state('a');
      await mates.update('a', 'respond', {code: from.code, accept: true});
      return {a: (await mates.state('a')).profile.code, b: from.code};
    },
    feed: async user => Object.fromEntries((await mates.state(user)).posts.map(post => [post.id, post]))};
}

test('ids are unique, case-insensitive, changeable and released', async () => {
  const {mates} = setup();
  assert.equal((await mates.state('a')).profile.handle, false);
  await mates.update('a', 'handle', {name: 'Run_King'});
  assert.deepEqual([(await mates.state('a')).profile.name, (await mates.state('a')).profile.handle], ['Run_King', true]);
  await assert.rejects(mates.update('b', 'handle', {name: 'run_king'}), status(409));
  for (const name of ['a', 'has space', '_x1', 'x'.repeat(16), 'a/b', '..', null]) await assert.rejects(mates.update('b', 'handle', {name}), status(400));
  await assert.rejects(mates.update('b', 'handle', {name: 'Admin'}), status(409));
  await mates.update('a', 'handle', {name: 'RUN_king'});
  await mates.update('a', 'handle', {name: '러너'});
  await mates.update('b', 'handle', {name: 'run_king'});
  await mates.deleteAccount('a');
  await mates.update('c', 'handle', {name: '러너'});
});

test('requests by id', async () => {
  const {mates} = setup();
  await mates.update('a', 'handle', {name: '지윤'});
  await assert.rejects(mates.update('b', 'request', {handle: '없는사람'}), status(404));
  await assert.rejects(mates.update('a', 'request', {handle: '지윤'}), status(400));
  await mates.update('b', 'request', {handle: ' @지윤 '});
  assert.equal((await mates.state('a')).connections[0].status, 'pending');
  await mates.update('b', 'request', {handle: '데모메이트'});
  assert.ok((await mates.state('b')).posts.length > 20);
});

test('everything is shared by default; hidden boards and goals never leak', async () => {
  const world = setup();
  await world.pair();
  await world.boards.putPhoto('a', {hash, data: 'data:image/jpeg;base64,' + jpeg.toString('base64')});
  const first = {core: goal('비밀 목표'), '0:main': goal('비밀 영역'), '0:0': goal('러닝', '2026-12-01T00:00:00.000Z', 'cloud:' + hash), '0:1': goal('숨김')};
  await world.save('a', fill('', first), fill('abcd1234', {core: goal('마라톤')}, {theme: 'ocean'}));
  let posts = await world.feed('b');
  assert.deepEqual(Object.keys(posts).sort(), ['0:0', '0:1', '0:main', 'abcd1234/core', 'core']);
  assert.deepEqual([posts['0:0'].area, posts['0:0'].board, posts['0:0'].hasPhoto, posts['0:0'].hash], ['비밀 영역', '비밀 목표', 1, undefined]);
  assert.deepEqual((await world.mates.state('b')).connections[0].boards, [{key: '', title: '비밀 목표', theme: 'pastel'}, {key: 'abcd1234', title: '마라톤', theme: 'ocean'}]);
  const {code} = (await world.mates.state('b')).connections[0];
  assert.deepEqual(await world.mates.photo('b', code, '0:0'), jpeg);

  await world.save('a', fill('', first, {hiddenGoals: ['core', '0:main', '0:1']}), fill('abcd1234', {core: goal('마라톤')}, {hidden: true}));
  posts = await world.feed('b');
  assert.deepEqual(Object.keys(posts), ['0:0']);
  assert.doesNotMatch(JSON.stringify(await world.mates.state('b')), /비밀|숨김|마라톤/);
  await world.save('a', fill('', first, {hiddenGoals: ['0:0']}));
  await assert.rejects(world.mates.photo('b', code, '0:0'), status(404));
  await assert.rejects(world.mates.photo('c', code, '0:0'), status(404));
});

test('saving from an older app keeps goals hidden', async () => {
  const world = setup();
  await world.pair();
  await world.save('a', fill('', {'0:0': goal('비밀')}, {hiddenGoals: ['0:0']}));
  const {settings, ...old} = fill('', {'0:0': goal('비밀'), '0:1': goal('새 목표')});
  await world.save('a', old);
  assert.deepEqual(Object.keys(await world.feed('b')), ['0:1']);
  assert.deepEqual((await world.boards.get('a')).collection.boards[0].settings.hiddenGoals, ['0:0']);
});

test('likes and reports follow a goal to its new cell', async () => {
  const world = setup();
  const {a} = await world.pair();
  await world.save('a', fill('', {'0:0': goal('러닝'), '1:0': goal('독서'), '2:0': goal('명상')}));
  await world.mates.update('b', 'cheer', {code: a, id: '0:0', cheer: 'heart'});
  await world.mates.update('b', 'report', {code: a, id: '2:0', reason: 'spam'});
  await world.save('a', fill('', {'1:0': goal('러닝'), '0:0': goal('명상'), '2:0': goal('독서')}));
  let posts = await world.feed('b');
  assert.deepEqual([posts['1:0'].cheer, posts['2:0'].cheer, posts['0:0']], ['heart', null, undefined]);
  assert.equal((await world.mates.state('a')).received[0].title, '러닝');
  await world.mates.update('b', 'cheer', {code: a, id: '1:0', cheer: null});
  posts = await world.feed('b');
  assert.equal(posts['1:0'].cheer, null);
  assert.equal((await world.mates.state('a')).received.length, 0);
});

test('moving a goal is not news, editing it is', async () => {
  const world = setup();
  await world.pair();
  await world.save('a', fill('', {'0:0': goal('러닝'), '1:0': goal('독서')}));
  const before = (await world.feed('b'))['0:0'].updatedAt;
  await new Promise(resolve => setTimeout(resolve, 5));
  await world.save('a', fill('', {'3:3': goal('러닝'), '1:0': goal('독서 2권')}));
  const posts = await world.feed('b');
  assert.equal(posts['3:3'].updatedAt, before);
  assert.ok(posts['1:0'].updatedAt > before);
});

test('someone still on an older app shares only what they picked, until they choose an id', async () => {
  const world = setup();
  await world.mates.update('b', 'handle', {name: '민수'});
  await world.save('a', fill('', {'0:0': goal('러닝'), '0:1': goal('비밀')}));
  const code = (await world.mates.state('a')).profile.code;
  const mine = (await world.mates.state('b')).profile.code;
  await world.mates.update('b', 'request', {code});
  await world.mates.update('a', 'respond', {code: mine, accept: true});
  assert.deepEqual(await world.feed('b'), {});
  await world.mates.update('a', 'sharing', {code: mine, goals: [{id: '0:0', title: '러닝', area: '건강', tint: 0, doneAt: null}]});
  await world.mates.update('b', 'cheer', {code, id: '0:0', cheer: 'heart'});
  assert.deepEqual(Object.keys(await world.feed('b')), ['0:0']);
  await assert.rejects(world.mates.update('a', 'profile', {name: '민수'}), status(409));

  await world.mates.update('a', 'handle', {name: '지윤'});
  const posts = await world.feed('b');
  assert.deepEqual(Object.keys(posts).sort(), ['0:0', '0:1']);
  assert.equal(posts['0:0'].cheer, 'heart');
  await assert.rejects(world.mates.update('a', 'sharing', {code: mine, goals: []}), status(400));
});

test('deleting an account also deletes its reports', async () => {
  const world = setup();
  const {a} = await world.pair();
  await world.save('a', fill('', {'0:0': goal('러닝'), '1:0': goal('독서')}));
  const reports = async () => (await world.db.collection('reports').get()).docs.length;
  await world.mates.update('b', 'report', {code: a, id: '0:0', reason: 'spam'});
  assert.equal(await reports(), 1);
  await world.mates.deleteAccount('c');
  assert.equal(await reports(), 1);
  await world.mates.deleteAccount('b');
  assert.equal(await reports(), 0);
});
