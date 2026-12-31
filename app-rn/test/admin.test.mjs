// The admin page's numbers, actions and access rules, on the real server code.
import assert from 'node:assert/strict';
import test from 'node:test';
import {adminSession, createAdmin, createAdminRoutes} from '../../server/admin.js';
import {signState} from '../../server/auth.js';
import {createBoards} from '../../server/boards.js';
import {createMates} from '../../server/mates.js';
import * as M from '../src/lib/model.ts';
import {createFakeCloud} from '../tools/fake-cloud.mjs';

process.env.AUTH_STATE_KEY = 'x'.repeat(40);
process.env.ADMIN_EMAILS = 'owner@example.com';
const goal = (text, doneAt = null) => ({text, doneAt, photo: null});

async function setup() {
  const {db, bucket} = createFakeCloud();
  const mates = createMates(db, bucket), boards = createBoards(db, bucket);
  const admin = createAdmin(db, bucket, async user => { await mates.deleteAccount(user); await boards.deleteAll(user); });
  const board = Object.entries({core: goal('비밀 목표'), '0:main': goal('건강'), '0:0': goal('러닝', '2026-12-01T00:00:00.000Z'), '0:1': goal('독서')})
    .reduce((next, [id, value]) => M.withGoal(next, id, value), M.createBoard('abcd1234'));
  await boards.save('google:1', {collection: {version: 2, active: 0, boards: [board]}, force: true});
  for (const [user, name] of [['google:1', '지윤'], ['apple:2', '민수']]) await mates.update(user, 'handle', {name});
  await mates.update('apple:2', 'request', {handle: '지윤'});
  const {connections: [from]} = await mates.state('google:1');
  await mates.update('google:1', 'respond', {code: from.code, accept: true});
  const code = (await mates.state('google:1')).profile.code;
  await mates.update('apple:2', 'report', {code, id: 'abcd1234/0:0', reason: 'spam'});
  return {db, mates, boards, admin, code, feed: async () => (await mates.state('apple:2')).posts.length};
}

test('counts people and boards without sending what they wrote', async () => {
  const {admin} = await setup();
  const view = await admin.overview(true);
  assert.deepEqual(view.people.map(person => person.name).sort(), ['민수', '지윤']);
  const person = view.people.find(item => item.name === '지윤');
  assert.equal(person.boards[0], '1' + '121000000' + '0'.repeat(63));
  assert.deepEqual([person.mates, person.reports], [1, 1]);
  assert.equal(view.days.at(-1).count, 2);
  assert.deepEqual([view.reports[0].title, view.reports[0].owner, view.reports[0].open], ['러닝', '지윤', true]);
  const sent = JSON.stringify(view);
  for (const secret of ['비밀 목표', '독서', 'google:1', 'apple:2']) assert.equal(sent.includes(secret), false);
});

test('stopping someone from sharing hides them, and can be undone', async () => {
  const {admin, mates, feed, code} = await setup();
  const id = (await admin.overview(true)).people.find(person => person.name === '지윤').id;
  assert.ok(await feed() > 0);
  await admin.act({action: 'restrict', id});
  assert.equal(await feed(), 0);
  assert.equal((await mates.state('apple:2')).connections.length, 0);
  await assert.rejects(mates.board('apple:2', code), error => error.status === 404);
  await assert.rejects(mates.update('google:1', 'request', {handle: '민수'}), error => error.status === 403);
  await assert.rejects(mates.update('google:1', 'handle', {name: '새이름'}), error => error.status === 403);
  await admin.act({action: 'allow', id});
  assert.ok(await feed() > 0);
});

test('reports close and reopen; deleting needs the exact name', async () => {
  const {admin, db} = await setup();
  const {people, reports: [report]} = await admin.overview(true);
  await admin.act({action: 'close', id: report.id});
  assert.equal((await admin.overview()).reports[0].open, false);
  await admin.act({action: 'reopen', id: report.id});
  assert.equal((await admin.overview()).reports[0].open, true);
  const {id} = people.find(person => person.name === '지윤');
  await assert.rejects(admin.act({action: 'delete', id, name: '민수'}), error => error.status === 400);
  await admin.act({action: 'delete', id, name: '지윤'});
  assert.deepEqual((await admin.overview()).people.map(person => person.name), ['민수']);
  assert.equal((await db.collection('boards').doc('google:1').get()).exists, false);
});

test('only a signed admin session gets in, and only the page itself can change things', async () => {
  const {admin} = await setup();
  let sent;
  const routes = createAdminRoutes(admin, {send: (_, status, body) => { sent = {status, body}; }, redirect: (_, location) => { sent = {location}; },
    readJson: async request => request.body, cookie: request => request.token, publicUrl: () => 'https://app.test'});
  const ask = (path, token, extra = {}) => routes({method: 'GET', headers: {}, token, ...extra}, {}, new URL('https://app.test' + path));
  const token = adminSession('owner@example.com').split(';')[0].split('=')[1];
  const later = Date.now() + 60_000;
  await ask('/admin/api/overview', token);
  assert.equal(sent.body.people.length, 2);
  for (const bad of ['', 'x.y', token.slice(0, -2) + 'aa', signState({k: 'admin', m: 'other@example.com', e: later}), signState({k: 'admin', m: 'owner@example.com', e: 1}),
    signState({p: 'google', c: 'c', n: 'n', m: 'owner@example.com', e: later}), signState({k: 'admin-login', m: 'owner@example.com', e: later})]) {
    for (const path of ['/admin/api/overview', '/admin/api/photo']) await assert.rejects(ask(path, bad), error => error.status === 401);
    await assert.rejects(ask('/admin/api/act', bad, {method: 'POST', headers: {origin: 'https://app.test'}, body: {}}), error => error.status === 401);
    await ask('/admin', bad);
    assert.match(String(sent.body), /Google로 로그인/);
  }
  for (const origin of [undefined, 'https://evil.test']) {
    await assert.rejects(ask('/admin/api/act', token, {method: 'POST', headers: {origin}, body: {}}), error => error.status === 403);
  }
});
