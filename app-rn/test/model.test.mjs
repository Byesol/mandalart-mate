import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as M from '../src/lib/model.ts';
import {examples, startBoard} from '../src/lib/examples.ts';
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
  assert.deepEqual({...M.createBoard(), key: undefined, settings: undefined}, {...plain(old.createBoard()), key: undefined, settings: undefined});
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

test('swapping cells moves goals, areas with their actions, and hidden marks', () => {
  let board = M.withGoal(M.withGoal(M.withGoal(M.createBoard(), '1:main', goal('커리어')), '1:3', goal('포트폴리오', null, 'photo')), '2:0', goal('독서'));
  board = M.withHidden(board, '1:3', true);
  const actions = M.swapGoals(board, '1:3', '2:0');
  assert.deepEqual([actions.goals[1].actions[3].text, actions.goals[2].actions[0].photo], ['독서', 'photo']);
  assert.deepEqual(actions.settings.hiddenGoals, ['2:0']);
  const areas = M.swapGoals(board, '1:main', '7:main');
  assert.deepEqual([areas.goals[7].main.text, areas.goals[7].actions[3].text, areas.goals[1].main.text], ['커리어', '포트폴리오', '']);
  assert.deepEqual(areas.goals.map(group => group.block), M.groups);
  assert.deepEqual(areas.settings.hiddenGoals, ['7:3']);
  assert.deepEqual(M.swapGoals(areas, '7:main', '1:main'), board);
  for (const [from, to] of [['core', '1:main'], ['1:main', '1:3'], ['1:3', '1:3'], ['1:3', 'core']]) assert.equal(M.swapGoals(board, from, to), board);
});

test('board settings: defaults for older boards, unknown values dropped', () => {
  const [plainBoard, custom] = M.normalizeCollection({version: 2, active: 0, boards: [{...M.createBoard(), settings: undefined},
    {...M.createBoard('abcd1234'), settings: {theme: 'constructor', hidden: true, hiddenGoals: ['0:1', '0:1', '9:9', 4]}}]}, () => 'x').boards;
  assert.deepEqual(plainBoard.settings, {theme: 'pastel', hidden: false, hiddenGoals: []});
  assert.deepEqual(custom.settings, {theme: 'pastel', hidden: true, hiddenGoals: ['0:1']});
  for (const {palettes} of Object.values(M.themes)) assert.ok(palettes.length === 9 && palettes.flat().every(value => /^#[0-9a-f]{6}$/.test(value)));
});

test('mate boards follow the mate’s own order and theme', () => {
  const post = (id, title, board) => ({id, title, board});
  const posts = [post('core', '건강', '건강'), post('abcd1234/0:0', '5km', '마라톤')];
  assert.deepEqual(S.mateBoards(posts).map(board => board.title), ['건강', '마라톤']);
  const sorted = S.mateBoards(posts, [{key: 'abcd1234', title: '마라톤', theme: 'ocean'}, {key: '', title: '건강', theme: 'pastel'}]);
  assert.deepEqual(sorted.map(board => [board.title, board.theme]), [['마라톤', 'ocean'], ['건강', 'pastel']]);
  assert.equal(S.boardFromPosts(posts, 'ocean').settings.theme, 'ocean');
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
  assert.deepEqual(['지윤', ' Run_King ', 'a', '두 단어', '_x'].map(S.validHandle), [true, true, false, false, false]);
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

test('the ways to start a board', () => {
  const log = startBoard('log', 'abcd1234');
  assert.ok(log.goals.every(group => group.actions.every(goal => !M.filled(goal))));
  assert.equal(M.progress(log).total, 64);
  assert.deepEqual(log.goals.map(group => group.main.text).slice(0, 2), ['1~8', '9~16']);
  assert.equal(log.goals[7].main.text, '57~64');
  assert.equal(M.progress(M.withGoal(log, '0:0', {text: '26/12/31', doneAt: '2026-12-31', photo: null})).percent, 2);
  assert.ok(M.isLog({...log, settings: {...log.settings, log: undefined}}) && !M.isLog(startBoard('goal', '')));
  const [map] = M.normalizeCollection({version: 2, active: 0, boards: [startBoard('map', 'abcd1234')]}, () => 'x').boards;
  assert.ok(M.isPlain(map) && map.settings.lines && !M.populatedGoals(map).length);
  assert.equal(M.isPlain(startBoard('goal', '')), false);
  // Saved by the first version of the look
  const {settings} = M.normalizeCollection({version: 2, active: 0, boards: [{...startBoard('goal', ''), settings: {look: 'map'}}]}, () => 'x').boards[0];
  assert.ok(settings.lines && settings.plain);
  assert.deepEqual(examples.map(item => item.start), ['goal', 'log', 'map']);
});

test('numbers still to be ticked off are not news', () => {
  const post = {id: 'abcd1234/0:0', title: '1', doneAt: null, hasPhoto: 0};
  assert.equal(S.isNews(post), false);
  assert.ok(S.isNews({...post, doneAt: '2026-01-01T00:00:00.000Z'}) && S.isNews({...post, title: '러닝'}));
});

test('alerts', () => {
  const data = {profile: {}, posts: [{code: 'a', id: '0:0', title: '러닝', doneAt: '2026-01-03'}, {code: 'a', id: '0:1', title: '물', doneAt: null}],
    received: [{code: 'a', id: '0:0', title: '책', cheer: 'heart', cheerAt: '2026-01-04'}],
    connections: [{code: 'a', status: 'accepted', outgoing: 1, acceptedAt: '2026-01-02'}, {code: 'b', status: 'pending', outgoing: 0}]};
  assert.deepEqual(S.alertsOf(data).map(item => item.kind), ['like', 'done', 'joined']);
  assert.equal(S.unreadCount(data, '2026-01-01'), 3);
  assert.equal(S.unreadCount(data, '2026-01-05'), 1);
});
