// Shows the admin page on made-up people: node tools/admin-preview.mjs, then http://localhost:8790/admin
// Everyone is signed in, so this must never be deployed.
import http from 'node:http';
import {adminSession, createAdmin, createAdminRoutes} from '../../server/admin.js';
import {createBoards} from '../../server/boards.js';
import {createMates} from '../../server/mates.js';
import * as M from '../src/lib/model.ts';
import {createFakeCloud} from './fake-cloud.mjs';

process.env.AUTH_STATE_KEY = 'preview'.repeat(6);
process.env.ADMIN_EMAILS = 'owner@example.com';
const {db, bucket} = createFakeCloud();
const mates = createMates(db, bucket), boards = createBoards(db, bucket);
let seed = 7;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const day = 86_400_000;
const people = Number(process.argv[2] ?? 57);
for (let index = 0; index < people; index++) {
  const uid = (random() < 0.6 ? 'google:' : 'apple:') + index;
  const madeAt = Date.now() - Math.floor(random() ** 1.6 * 70 * day);
  await db.collection('profiles').doc(uid).set({code: String(index).padStart(14, '0'), name: '예시' + (index + 1), handle: true, madeAt, ...(index === 9 ? {restricted: true} : {})});
  await db.collection('codes').doc(String(index).padStart(14, '0')).set({uid});
  if (random() < 0.12) continue;
  const list = Array.from({length: 1 + Math.floor(random() * 3)}, (_, place) => {
    let board = M.createBoard('board' + String(place).padStart(3, '0'));
    const depth = random() ** 1.5;
    for (let block = 0; block < 8; block++) for (const slot of ['main', 0, 1, 2, 3, 4, 5, 6, 7]) {
      if (random() < depth) board = M.withGoal(board, block + ':' + slot, {text: '목표', doneAt: random() < 0.3 ? '2026-12-01T00:00:00.000Z' : null, photo: null});
    }
    return board;
  });
  await boards.save(uid, {collection: {version: 2, active: 0, boards: list}, force: true});
  await db.collection('boards').doc(uid).update({updatedAt: new Date(madeAt + random() * (Date.now() - madeAt)).toISOString(), madeAt});
  if (index > 1 && random() < 0.5) await db.collection('links').doc('l' + index).set({members: [uid, 'google:none', 'apple:none'], status: 'accepted'});
}
if (people) for (const [hours, reason, title, status] of [[30, 'abuse', '신고된 목표 예시', 'open'], [2, 'spam', '광고처럼 보이는 조금 더 긴 목표 예시 문장', 'open'], [90, 'other', '처리한 목표 예시', 'closed']]) {
  const owners = (await db.collection('profiles').get()).docs.filter(doc => !doc.id.startsWith('demo'));
  await db.collection('reports').add({reporter: owners[3].id, owner: owners[4 + hours % 5].id, goalId: '0:0', reason, title, hasPhoto: reason === 'spam', block: hours === 30,
    createdAt: new Date(Date.now() - hours * 3_600_000).toISOString(), status});
}
const admin = createAdmin(db, bucket, async user => { await mates.deleteAccount(user); await boards.deleteAll(user); });
const token = adminSession('owner@example.com').split(';')[0].split('=')[1];
const port = Number(process.env.PORT ?? 8790);
const send = (response, status, body, headers = {}) => {
  const json = typeof body === 'object' && !Buffer.isBuffer(body);
  response.writeHead(status, {...(json ? {'Content-Type': 'application/json'} : {}), ...headers});
  response.end(json ? JSON.stringify(body) : body);
};
const routes = createAdminRoutes(admin, {send, redirect: (response, location) => send(response, 302, '', {Location: location}),
  readJson: async request => { let text = ''; for await (const chunk of request) text += chunk; return JSON.parse(text); },
  cookie: request => (request.url.includes('signedout') ? '' : token), publicUrl: request => 'http://' + request.headers.host});
http.createServer((request, response) => routes(request, response, new URL(request.url, 'http://localhost'))
  .catch(error => send(response, error.status ?? 500, {error: error.message}))).listen(port, '127.0.0.1', () => console.log('http://localhost:' + port + '/admin'));
