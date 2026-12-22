import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as M from '../src/lib/model.ts';
import * as S from '../src/lib/social.ts';
import {readCallback} from '../src/lib/auth-callback.ts';

// The earlier app's model, used as the reference for ids and positions.
const sandbox = {};
vm.runInNewContext(readFileSync(new URL('../../web/model.js', import.meta.url), 'utf8'), sandbox);
const old = sandbox.Mandalart;
const goal = (text, doneAt = null, photo = null) => ({text, doneAt, photo});
const plain = value => JSON.parse(JSON.stringify(value));

test('every cell maps to the same goal id as the earlier app', () => {
  const board = M.createBoard();
  for (let block = 0; block < 9; block++) for (let position = 0; position < 9; position++) {
    assert.equal(M.boardCell(board, block, position).id, old.boardCell(board, block, position).id);
  }
  assert.deepEqual({...M.createBoard(), key: undefined}, {...plain(old.createBoard()), key: undefined});
  assert.deepEqual(M.palettes, plain(old.palettes));
});

test('progress counts only action goals and next slot matches', () => {
  let board = M.createBoard();
  board = M.withGoal(board, 'core', goal('중심', '2026-12-01T00:00:00.000Z'));
  board = M.withGoal(board, '0:main', goal('건강', '2026-12-02T00:00:00.000Z'));
  board = M.withGoal(board, '0:0', goal('러닝', '2026-12-03T00:00:00.000Z'));
  board = M.withGoal(board, '0:2', goal('', null, 'data:image/jpeg;base64,AA=='));
  const {completed, ...rest} = M.progress(board);
  assert.deepEqual(rest, {total: 2, done: 1, percent: 50});
  assert.deepEqual(completed.map(entry => entry.id), ['0:0', '0:main', 'core']);
  assert.equal(old.progress(board).percent, 50);
  for (let index = 0; index < 8; index++) assert.equal(M.nextGroupSlot(board, index), old.nextGroupSlot(board, index));
});

test('withGoal changes one goal and keeps the rest identical', () => {
  const before = M.createBoard();
  const after = M.withGoal(before, '3:5', goal('새 목표'));
  assert.equal(before.goals[3].actions[5].text, '');
  assert.equal(after.goals[3].actions[5].text, '새 목표');
  assert.equal(after.goals[2], before.goals[2]);
  assert.equal(after.goals[3].actions[4], before.goals[3].actions[4]);
});

test('normalizeCollection repairs old boards and rejects broken ones', () => {
  const board = plain(old.createBoard());
  const result = M.normalizeCollection({version: 2, active: 9, boards: [board, board]}, () => 'abcd1234');
  assert.deepEqual(result.boards.map(item => item.key), ['', 'abcd1234']);
  assert.equal(result.active, 1);
  assert.equal(M.normalizeCollection({version: 2, active: 0, boards: [{version: 1}]}, () => 'x'), null);
  assert.equal(M.normalizeCollection(null, () => 'x'), null);
});

test('shared ids, snapshots and change detection', () => {
  let first = M.withGoal(M.withGoal(M.createBoard(), '1:main', goal('커리어')), '1:3', goal('포트폴리오'));
  const second = M.withGoal(M.withGoal(M.createBoard('abcd1234'), 'core', goal('마라톤')), '0:0', goal('5km', null, 'data:image/jpeg;base64,AA=='));
  const entries = S.ownEntries([first, second]);
  assert.deepEqual(entries.map(entry => entry.fullId), ['1:main', '1:3', 'abcd1234/core', 'abcd1234/0:0']);
  assert.deepEqual(S.snapshot(entries[1], true), {id: '1:3', title: '포트폴리오', area: '커리어', board: '목표판 1', tint: 1, doneAt: null, hasPhoto: false});
  assert.deepEqual(S.snapshot(entries[3], true), {id: 'abcd1234/0:0', title: '5km', area: '실행 목표', board: '마라톤', tint: 0, doneAt: null, hasPhoto: true});
  assert.equal(S.snapshot(entries[3], false).hasPhoto, false);
  // Renaming an area also refreshes its action goals; deleting a board refreshes everything on it.
  assert.deepEqual(S.changedIds([first, second], [M.withGoal(first, '1:main', goal('일')), second]), ['1:main', '1:3']);
  assert.deepEqual(S.changedIds([first, second], [first]), ['abcd1234/core', 'abcd1234/0:0']);
  assert.deepEqual(S.changedIds([first], [first]), []);
});

test('unread badge counts incoming requests and new likes', () => {
  const data = {connections: [{status: 'pending', outgoing: 0}, {status: 'pending', outgoing: 1}, {status: 'accepted', outgoing: 0}],
    received: [{cheerAt: '2026-12-02'}, {cheerAt: '2026-12-01'}, {cheerAt: null}]};
  assert.equal(S.unreadCount(data, '2026-12-01'), 2);
  assert.equal(S.unreadCount(null, ''), 0);
});

test('text helpers', () => {
  assert.equal(M.objectParticle('주 3회 러닝'), '을');
  assert.equal(M.objectParticle('사이드 프로젝트 출시'), '를');
  assert.equal(S.cleanCode(' mt-de30 de30-de30de '), 'DE30DE30DE30DE');
  assert.equal(M.ago('2026-12-22T00:00:00Z', Date.parse('2026-12-22T03:00:00Z')), '3시간 전');
});

test('login callback accepts only the app link with one server code', () => {
  const base = 'io.github.byesol.mandalartmate://auth/callback';
  const code = 'a'.repeat(43);
  assert.deepEqual(readCallback(base + '?code=' + code), {code});
  assert.deepEqual(readCallback(base + '?error=denied'), {error: true});
  for (const bad of [base, base + '?code=short', base + '?code=' + code + '&code=' + code, base + 'x?code=' + code, 'https://auth/callback?code=' + code]) {
    assert.equal(readCallback(bad), null);
  }
});
