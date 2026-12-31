import http from 'node:http';
import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
import {Storage} from '@google-cloud/storage';
import {HttpError, appCallback, lifetimes, providers, randomToken, readState, revokeApple, sha256, signState} from './auth.js';
import {createAdmin, createAdminRoutes, finishAdminLogin} from './admin.js';
import {pages} from './pages.js';
import {createMates, photoLimit} from './mates.js';
import {boardPhotoLimit, createBoards} from './boards.js';

initializeApp();
const auth = getAuth();
const db = getFirestore();
const bucket = new Storage().bucket(process.env.PHOTO_BUCKET);
const mates = createMates(db, bucket);
const boards = createBoards(db, bucket);
const authCodes = db.collection('authCodes');
const appleTokens = db.collection('appleTokens');
const nativeOrigins = new Set(['capacitor://localhost', 'https://localhost']);
const security = {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer'};

function publicUrl(request) {
  const configured = process.env.PUBLIC_URL;
  if (configured) return configured.replace(/\/$/, '');
  return 'https://' + request.headers.host;
}

function send(response, status, body, headers = {}) {
  const json = typeof body === 'object' && !Buffer.isBuffer(body);
  response.writeHead(status, {...security, ...(json ? {'Content-Type': 'application/json; charset=utf-8'} : {}), ...headers});
  response.end(json ? JSON.stringify(body) : body);
}

function redirect(response, location, headers = {}) {
  send(response, 302, '', {Location: location, ...headers});
}

async function readJson(request, limit = 40_000) {
  if (!request.headers['content-type']?.startsWith('application/json')) throw new HttpError(415, '지원하는 요청 형식이 아니에요.');
  if (Number(request.headers['content-length']) > limit) throw new HttpError(413, '보내는 데이터가 너무 커요.');
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > limit) throw new HttpError(413, '보내는 데이터가 너무 커요.');
    chunks.push(chunk);
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
    return data;
  } catch {
    throw new HttpError(400, '보내는 데이터를 확인해 주세요.');
  }
}

function cookie(request, name) {
  for (const part of (request.headers.cookie ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return value.join('=');
  }
  return '';
}

async function startLogin(request, response, url) {
  const provider = url.searchParams.get('provider');
  const challenge = url.searchParams.get('challenge');
  if (!Object.hasOwn(providers, provider) || !/^[A-Za-z0-9_-]{43}$/.test(challenge ?? '')) {
    throw new HttpError(400, '로그인 요청을 확인해 주세요.');
  }
  if (!providers[provider].ready()) return redirect(response, appCallback + '?error=unavailable');
  const nonce = randomToken();
  const state = signState({p: provider, c: challenge, n: sha256(nonce), e: Date.now() + lifetimes.stateLifetime});
  redirect(response, providers[provider].authorize(publicUrl(request) + '/auth/callback', state), {
    'Set-Cookie': 'mm_login=' + nonce + '; Max-Age=600; Path=/auth; HttpOnly; Secure; SameSite=Lax'
  });
}

async function finishLogin(request, response, url) {
  const clear = {'Set-Cookie': 'mm_login=; Max-Age=0; Path=/auth; HttpOnly; Secure; SameSite=Lax'};
  const state = readState(url.searchParams.get('state'));
  const nonce = cookie(request, 'mm_login');
  const code = url.searchParams.get('code');
  if (state?.k === 'admin-login') {
    if (!nonce || sha256(nonce) !== state.n || !code || code.length > 4096) return redirect(response, '/admin?error=failed', clear);
    try {
      const session = await finishAdminLogin(code, publicUrl(request) + '/auth/callback');
      return redirect(response, session ? '/admin' : '/admin?error=account', {'Set-Cookie': session ? [clear['Set-Cookie'], session] : clear['Set-Cookie']});
    } catch (error) {
      console.error('Admin login:', error.message);
      return redirect(response, '/admin?error=failed', clear);
    }
  }
  if (!state || !Object.hasOwn(providers, state.p) || !nonce || sha256(nonce) !== state.n || !code || code.length > 4096 || url.searchParams.has('error')) {
    return redirect(response, appCallback + '?error=denied', clear);
  }
  try {
    const result = await providers[state.p].user(code, publicUrl(request) + '/auth/callback');
    const uid = typeof result === 'string' ? result : result.uid;
    if (result.appleRefreshToken) await appleTokens.doc(uid).set({refreshToken: result.appleRefreshToken, updatedAt: Date.now()});
    const appCode = randomToken();
    await authCodes.doc(sha256(appCode)).create({uid, challenge: state.c, expiresAt: Date.now() + lifetimes.codeLifetime});
    redirect(response, appCallback + '?code=' + appCode, clear);
  } catch (error) {
    console.error('Login callback:', state.p, error.message);
    redirect(response, appCallback + '?error=failed', clear);
  }
}

async function deleteUser(user) {
  const token = await appleTokens.doc(user).get();
  if (token.exists) await revokeApple(token.get('refreshToken'));
  await mates.deleteAccount(user);
  await boards.deleteAll(user);
  await appleTokens.doc(user).delete().catch(() => {});
  await auth.deleteUser(user).catch(error => { if (error.code !== 'auth/user-not-found') throw error; });
}

async function exchangeCode(request) {
  const {code, verifier} = await readJson(request, 2000);
  if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(code) ||
      typeof verifier !== 'string' || !/^[A-Za-z0-9_-]{43,128}$/.test(verifier)) {
    throw new HttpError(400, '로그인 정보를 확인해 주세요.');
  }
  const ref = authCodes.doc(sha256(code));
  const uid = await db.runTransaction(async tx => {
    const entry = await tx.get(ref);
    if (!entry.exists) return null;
    tx.delete(ref);
    if (entry.get('expiresAt') < Date.now() || entry.get('challenge') !== sha256(verifier)) return null;
    return entry.get('uid');
  });
  if (!uid) throw new HttpError(401, '로그인이 만료되었어요. 다시 시도해 주세요.');
  return {token: await auth.createCustomToken(uid)};
}

async function currentUser(request) {
  const header = request.headers.authorization ?? '';
  const match = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(header);
  if (!match || header.length > 8192) throw new HttpError(401, '메이트를 보려면 로그인해 주세요.');
  try {
    return (await auth.verifyIdToken(match[1])).uid;
  } catch {
    throw new HttpError(401, '다시 로그인해 주세요.');
  }
}

async function matesApi(request, response, url, cors) {
  const user = await currentUser(request);
  const route = url.pathname.slice('/api/mates/'.length);
  if (request.method === 'GET') {
    if (route === 'state') return send(response, 200, await mates.state(user), cors);
    if (route === 'board') return send(response, 200, await mates.board(user, url.searchParams.get('code')), cors);
    if (route === 'backup') return send(response, 200, await boards.get(user), cors);
    if (route === 'backupphoto') {
      const bytes = await boards.getPhoto(user, url.searchParams.get('hash'));
      return send(response, 200, bytes, {...cors, 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=31536000, immutable'});
    }
    if (route === 'photo') {
      const bytes = await mates.photo(user, url.searchParams.get('code'), url.searchParams.get('id'));
      return send(response, 200, bytes, {...cors, 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store'});
    }
  }
  if (request.method === 'DELETE' && route === 'account') {
    await deleteUser(user);
    return send(response, 200, {ok: true}, cors);
  }
  if (request.method !== 'PUT') throw new HttpError(404, '요청한 기능을 찾을 수 없어요.');
  if (route === 'backup') return send(response, 200, await boards.save(user, await readJson(request, 1_000_000)), cors);
  if (route === 'backupphoto') {
    await boards.putPhoto(user, await readJson(request, boardPhotoLimit + 400));
    return send(response, 200, {ok: true}, cors);
  }
  const data = await readJson(request, route === 'photo' ? photoLimit + 200 : route === 'sharing' ? 300_000 : 40_000);
  await mates.update(user, route, data);
  send(response, 200, {ok: true}, cors);
}

const adminRoutes = createAdminRoutes(createAdmin(db, bucket, deleteUser), {send, redirect, readJson, cookie, publicUrl});

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  const appRoute = url.pathname.startsWith('/api/mates/') || url.pathname === '/auth/token';
  const origin = request.headers.origin;
  const cors = origin ? {'Access-Control-Allow-Origin': origin, Vary: 'Origin'} : {};
  try {
    if (url.pathname === '/health') return send(response, 200, {ok: true});
    if (request.method === 'GET' && Object.hasOwn(pages, url.pathname)) {
      return send(response, 200, pages[url.pathname], {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300'});
    }
    if (request.method === 'GET' && url.pathname === '/auth/start') return await startLogin(request, response, url);
    if (request.method === 'GET' && url.pathname === '/auth/callback') return await finishLogin(request, response, url);
    if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) return await adminRoutes(request, response, url);
    if (!appRoute) return send(response, 404, {error: 'Not found'});
    if (origin && !nativeOrigins.has(origin)) return send(response, 403, {error: '지원하는 앱에서 열어 주세요.'});
    if (request.method === 'OPTIONS') {
      if (!origin) return send(response, 403, {error: '지원하는 앱에서 열어 주세요.'});
      return send(response, 204, '', {...cors, 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '600'});
    }
    if (url.pathname === '/auth/token') {
      if (request.method !== 'POST') throw new HttpError(404, '요청한 기능을 찾을 수 없어요.');
      return send(response, 200, await exchangeCode(request), cors);
    }
    await matesApi(request, response, url, cors);
  } catch (error) {
    if (response.headersSent) return response.destroy();
    if (error instanceof HttpError) return send(response, error.status, {error: error.message, ...(error.detail ?? {})}, cors);
    console.error('Request failed:', url.pathname, error.message);
    send(response, 500, {error: '메이트 기능을 연결하지 못했어요. 잠시 후 다시 시도해 주세요.'}, cors);
  }
});

server.listen(Number(process.env.PORT) || 8080);
