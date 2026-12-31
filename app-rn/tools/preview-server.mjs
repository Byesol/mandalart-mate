// Runs the real mates and backup code on in-memory data for the browser preview (npm run web).
// The bearer token is simply the user id, so this must never be deployed.
import http from 'node:http';
import {createBoards} from '../../server/boards.js';
import {createMates} from '../../server/mates.js';
import {createFakeCloud} from './fake-cloud.mjs';

const {db, bucket} = createFakeCloud();
const mates = createMates(db, bucket);
const boards = createBoards(db, bucket);

http.createServer(async (request, response) => {
  const cors = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, PUT, DELETE'};
  const send = (status, body, type = 'application/json') => {
    response.writeHead(status, {...cors, 'Content-Type': type});
    response.end(Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };
  if (request.method === 'OPTIONS') return send(200, {});
  try {
    const url = new URL(request.url, 'http://localhost');
    const route = url.pathname.replace('/api/mates/', '');
    const user = request.headers.authorization?.replace('Bearer ', '');
    if (!user) return send(401, {error: '로그인해 주세요.'});
    const query = name => url.searchParams.get(name);
    if (request.method === 'GET') {
      if (route === 'state') return send(200, await mates.state(user));
      if (route === 'backup') return send(200, await boards.get(user));
      if (route === 'backupphoto') return send(200, await boards.getPhoto(user, query('hash')), 'image/jpeg');
      if (route === 'photo') return send(200, await mates.photo(user, query('code'), query('id')), 'image/jpeg');
    }
    if (request.method === 'DELETE' && route === 'account') {
      await mates.deleteAccount(user);
      await boards.deleteAll(user);
      return send(200, {ok: true});
    }
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const data = JSON.parse(Buffer.concat(chunks).toString());
    if (route === 'backup') return send(200, await boards.save(user, data));
    if (route === 'backupphoto') await boards.putPhoto(user, data);
    else await mates.update(user, route, data);
    send(200, {ok: true});
  } catch (error) {
    if (!error.status) console.error(error);
    send(error.status ?? 500, {error: error.message, ...error.detail});
  }
}).listen(8787, '127.0.0.1', () => console.log('Preview API: http://localhost:8787'));
