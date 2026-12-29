// The owner's admin page: how many people use the app, how full their boards are, and the reports to handle.
// It never sends what people wrote or photographed, except the one goal that was reported.
import {readFileSync} from 'node:fs';
import {HttpError, adminEmails, providers, randomToken, readState, sha256, signState} from './auth.js';
import {boardPhotoKey, publicBoards} from './boards.js';
import {demoMate} from './mates.js';

const day = 86_400_000;
const korea = 9 * 3_600_000;
const koreanDay = time => new Date(time + korea).toISOString().slice(0, 10);
const personId = uid => sha256(uid).slice(0, 16);

// One digit per goal: 0 empty, 1 written, 2 done. The centre goal, then each area with its 8 actions.
function shape(board) {
  const cell = goal => (!goal.text.trim() && !goal.photo ? '0' : goal.doneAt ? '2' : '1');
  return cell(board.core) + board.goals.map(group => cell(group.main) + group.actions.map(cell).join('')).join('');
}
const actions = text => [...text.slice(1)].filter((_, index) => index % 9);

export function createAdmin(db, bucket, deleteUser) {
  const reports = db.collection('reports');
  let cache = null;

  async function load() {
    if (cache && Date.now() - cache.at < 60_000) return cache;
    const [profileDocs, boardDocs, linkDocs, reportDocs] = await Promise.all(
      ['profiles', 'boards', 'links', 'reports'].map(name => db.collection(name).get()));
    const people = new Map();
    const person = uid => {
      if (!people.has(uid)) {
        people.set(uid, {uid, id: personId(uid), name: '이름 없음', chosen: false, provider: uid.split(':')[0], joinedAt: null, savedAt: null,
          restricted: false, boards: [], mates: 0, reports: 0});
      }
      return people.get(uid);
    };
    for (const doc of profileDocs.docs) {
      Object.assign(person(doc.id), {name: doc.get('name'), chosen: doc.get('handle') === true, restricted: doc.get('restricted') === true,
        joinedAt: doc.createTime?.toMillis() ?? null});
    }
    for (const doc of boardDocs.docs) {
      const entry = person(doc.id);
      entry.savedAt = Date.parse(doc.get('updatedAt'));
      entry.joinedAt = Math.min(entry.joinedAt ?? Infinity, doc.createTime?.toMillis() ?? entry.savedAt);
      entry.boards = JSON.parse(doc.get('data')).boards.map(shape);
    }
    people.delete(demoMate.uid);
    for (const doc of linkDocs.docs) {
      if (doc.get('status') !== 'accepted' || doc.get('members').includes(demoMate.uid)) continue;
      for (const uid of doc.get('members')) if (people.has(uid)) people.get(uid).mates++;
    }
    for (const doc of reportDocs.docs) if (people.has(doc.get('owner'))) people.get(doc.get('owner')).reports++;
    return cache = {at: Date.now(), people, reports: reportDocs.docs.map(doc => ({id: doc.id, ...doc.data()}))};
  }

  async function overview(refresh) {
    if (refresh) cache = null;
    const {at, people, reports: found} = await load();
    const list = [...people.values()].sort((a, b) => (b.savedAt ?? b.joinedAt ?? 0) - (a.savedAt ?? a.joinedAt ?? 0));
    const days = Array.from({length: 30}, (_, index) => koreanDay(at - (29 - index) * day));
    const joined = Map.groupBy(list.filter(item => item.joinedAt), item => koreanDay(item.joinedAt));
    const name = uid => (uid === demoMate.uid ? demoMate.name : people.get(uid)?.name ?? '탈퇴한 사람');
    return {at, days: days.map(date => ({date, count: joined.get(date)?.length ?? 0})),
      people: list.map(({uid, ...item}) => item),
      reports: found.map(item => ({id: item.id, reason: item.reason, title: item.title ?? null, hasPhoto: item.hasPhoto === true, blocked: item.block === true,
        createdAt: Date.parse(item.createdAt), open: item.status === 'open', owner: name(item.owner), ownerId: people.has(item.owner) ? personId(item.owner) : null,
        reporter: name(item.reporter)})).sort((a, b) => b.open - a.open || (a.open ? a.createdAt - b.createdAt : b.createdAt - a.createdAt))};
  }

  async function find(id) {
    cache = null;
    const person = [...(await load()).people.values()].find(item => item.id === id);
    if (!person) throw new HttpError(404, '이미 탈퇴한 사람이에요.');
    return person;
  }

  async function reportPhoto(id) {
    const report = typeof id === 'string' && /^[A-Za-z0-9]{1,40}$/.test(id) ? await reports.doc(id).get() : null;
    if (!report?.exists) throw new HttpError(404, '신고를 찾을 수 없어요.');
    const owner = report.get('owner');
    const goal = publicBoards(await db.collection('boards').doc(owner).get()).flatMap(board => board.goals)
      .find(item => item.id === report.get('goalId') && item.title === report.get('title'));
    if (!goal?.hash) throw new HttpError(404, '사진이 이미 바뀌었거나 지워졌어요.');
    const [bytes] = await bucket.file(boardPhotoKey(owner, goal.hash)).download().catch(() => { throw new HttpError(404, '사진을 찾을 수 없어요.'); });
    return bytes;
  }

  async function act({action, id, name}) {
    if (typeof id !== 'string') throw new HttpError(400, '요청을 확인해 주세요.');
    if (action === 'close' || action === 'reopen') {
      const report = /^[A-Za-z0-9]{1,40}$/.test(id) ? await reports.doc(id).get() : null;
      if (!report?.exists) throw new HttpError(404, '신고를 찾을 수 없어요.');
      await report.ref.update({status: action === 'close' ? 'closed' : 'open', handledAt: action === 'close' ? new Date().toISOString() : null});
    } else if (action === 'restrict' || action === 'allow') {
      const person = await find(id);
      const profile = db.collection('profiles').doc(person.uid);
      if (!(await profile.get()).exists) throw new HttpError(409, '아직 메이트 기능을 쓰지 않는 사람이에요.');
      await profile.update({restricted: action === 'restrict'});
    } else if (action === 'delete') {
      const person = await find(id);
      // Typed by hand on the page, so a slip cannot delete someone.
      if (name !== person.name) throw new HttpError(400, '이름이 맞지 않아요.');
      await deleteUser(person.uid);
    } else throw new HttpError(400, '요청을 확인해 주세요.');
    cache = null;
  }

  return {overview, reportPhoto, act};
}

const file = name => readFileSync(new URL('./admin/' + name, import.meta.url));
const types = {css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', woff2: 'font/woff2'};
const assets = new Map(['admin.css', 'admin.js', '500.woff2', '700.woff2'].map(name => ['/admin/' + name, {body: file(name), type: types[name.split('.').pop()]}]));
const html = {app: file('index.html'), login: file('login.html')};
const headers = {'X-Robots-Tag': 'noindex', 'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
const sessionLength = 12 * 3_600_000;
const sessionCookie = (value, seconds) => 'mm_admin=' + value + '; Max-Age=' + seconds + '; Path=/admin; HttpOnly; Secure; SameSite=Lax';

// Signed tokens are also used for app logins, so an admin session is marked as one, and the address is checked again every time.
const signedIn = token => {
  const session = readState(token);
  return session?.k === 'admin' && adminEmails().has(session.m);
};

export function startAdminLogin(callback) {
  const nonce = randomToken();
  const state = signState({k: 'admin-login', n: sha256(nonce), e: Date.now() + 600_000});
  return {location: providers.google.authorize(callback, state, 'openid email'),
    cookie: 'mm_login=' + nonce + '; Max-Age=600; Path=/auth; HttpOnly; Secure; SameSite=Lax'};
}

// Returns the session cookie, or null when this Google account is not an admin.
export async function finishAdminLogin(code, callback) {
  const claims = await providers.google.claims(code, callback);
  const email = claims.email_verified === true ? String(claims.email).toLowerCase() : '';
  return adminEmails().has(email) ? adminSession(email) : null;
}
export const adminSession = email => sessionCookie(signState({k: 'admin', m: email, e: Date.now() + sessionLength}), sessionLength / 1000);

export function createAdminRoutes(admin, {send, redirect, readJson, cookie, publicUrl}) {
  return async (request, response, url) => {
    const path = url.pathname;
    const get = request.method === 'GET';
    if (get && assets.has(path)) {
      const {body, type} = assets.get(path);
      return send(response, 200, body, {'Content-Type': type, 'Cache-Control': type === types.woff2 ? 'public, max-age=2592000' : 'no-cache'});
    }
    if (get && path === '/admin/login') {
      const login = startAdminLogin(publicUrl(request) + '/auth/callback');
      return redirect(response, login.location, {'Set-Cookie': login.cookie});
    }
    const allowed = signedIn(cookie(request, 'mm_admin'));
    if (get && path === '/admin') return send(response, 200, html[allowed ? 'app' : 'login'], {...headers, 'Content-Type': 'text/html; charset=utf-8'});
    if (!allowed) throw new HttpError(401, '다시 로그인해 주세요.');
    if (get && path === '/admin/api/overview') return send(response, 200, await admin.overview(url.searchParams.has('refresh')), headers);
    if (get && path === '/admin/api/photo') return send(response, 200, await admin.reportPhoto(url.searchParams.get('id')), {...headers, 'Content-Type': 'image/jpeg'});
    if (request.method === 'POST') {
      // Only the admin page itself may change anything.
      if (request.headers.origin !== publicUrl(request)) throw new HttpError(403, '관리자 페이지에서 다시 시도해 주세요.');
      const data = await readJson(request, 2000);
      if (path === '/admin/api/logout') return send(response, 200, {ok: true}, {'Set-Cookie': sessionCookie('', 0)});
      if (path === '/admin/api/act') {
        await admin.act(data);
        return send(response, 200, {ok: true}, headers);
      }
    }
    throw new HttpError(404, '페이지를 찾을 수 없어요.');
  };
}
