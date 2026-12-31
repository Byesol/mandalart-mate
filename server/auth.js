import crypto from 'node:crypto';
import {contact} from './pages.js';

export const appCallback = 'io.github.byesol.mandalartmate://auth/callback';
const stateLifetime = 10 * 60 * 1000;
const codeLifetime = 5 * 60 * 1000;
const base64url = buffer => Buffer.from(buffer).toString('base64url');
export const sha256 = value => base64url(crypto.createHash('sha256').update(value).digest());

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function stateKey() {
  const key = process.env.AUTH_STATE_KEY;
  if (!key || key.length < 32) throw new HttpError(503, '로그인 서버 설정이 필요해요.');
  return key;
}

export function signState(payload) {
  const body = base64url(JSON.stringify(payload));
  const mac = base64url(crypto.createHmac('sha256', stateKey()).update(body).digest());
  return body + '.' + mac;
}

export function readState(value) {
  if (typeof value !== 'string' || value.length > 1024) return null;
  const [body, mac] = value.split('.');
  if (!body || !mac) return null;
  const expected = base64url(crypto.createHmac('sha256', stateKey()).update(body).digest());
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return payload && payload.e > Date.now() ? payload : null;
  } catch {
    return null;
  }
}

function decodeJwt(token) {
  const part = typeof token === 'string' ? token.split('.')[1] : '';
  try { return JSON.parse(Buffer.from(part, 'base64url').toString('utf8')); } catch { return null; }
}

async function postForm(url, fields) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8'},
    body: new URLSearchParams(fields),
    redirect: 'error',
    signal: AbortSignal.timeout(10000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new HttpError(502, '로그인 공급자에 연결할 수 없어요.');
  return data;
}

export const providers = {
  google: {
    ready: () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    authorize(redirect, state, scope = 'openid') {
      const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      url.search = new URLSearchParams({client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: redirect,
        response_type: 'code', scope, state, prompt: 'select_account'});
      return url.href;
    },
    async claims(code, redirect) {
      const clientId = process.env.GOOGLE_CLIENT_ID;
      const data = await postForm('https://oauth2.googleapis.com/token', {code, client_id: clientId,
        client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: redirect, grant_type: 'authorization_code'});
      const claims = decodeJwt(data.id_token);
      if (!claims || !['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss) ||
          claims.aud !== clientId || !(claims.exp * 1000 > Date.now()) || !/^[0-9]{1,64}$/.test(claims.sub ?? '')) {
        throw new HttpError(401, 'Google 계정을 확인할 수 없어요.');
      }
      return claims;
    },
    async user(code, redirect) {
      return 'google:' + (await providers.google.claims(code, redirect)).sub;
    }
  },
  kakao: {
    ready: () => Boolean(process.env.KAKAO_CLIENT_ID),
    authorize(redirect, state) {
      const url = new URL('https://kauth.kakao.com/oauth/authorize');
      url.search = new URLSearchParams({client_id: process.env.KAKAO_CLIENT_ID, redirect_uri: redirect,
        response_type: 'code', state});
      return url.href;
    },
    async user(code, redirect) {
      const fields = {grant_type: 'authorization_code', client_id: process.env.KAKAO_CLIENT_ID, redirect_uri: redirect, code};
      if (process.env.KAKAO_CLIENT_SECRET) fields.client_secret = process.env.KAKAO_CLIENT_SECRET;
      const token = await postForm('https://kauth.kakao.com/oauth/token', fields);
      const response = await fetch('https://kapi.kakao.com/v2/user/me', {
        headers: {Authorization: 'Bearer ' + token.access_token}, redirect: 'error', signal: AbortSignal.timeout(10000)
      });
      const profile = await response.json().catch(() => null);
      if (!response.ok || !Number.isSafeInteger(profile?.id)) throw new HttpError(401, '카카오 계정을 확인할 수 없어요.');
      return 'kakao:' + profile.id;
    }
  },
  apple: {
    ready: () => Boolean(process.env.APPLE_TEAM_ID && process.env.APPLE_KEY_ID && process.env.APPLE_SERVICES_ID &&
      process.env.APPLE_PRIVATE_KEY),
    authorize(redirect, state) {
      const url = new URL('https://appleid.apple.com/auth/authorize');
      url.search = new URLSearchParams({client_id: process.env.APPLE_SERVICES_ID, redirect_uri: redirect,
        response_type: 'code', response_mode: 'query', state});
      return url.href;
    },
    async user(code, redirect) {
      const clientId = process.env.APPLE_SERVICES_ID;
      const data = await postForm('https://appleid.apple.com/auth/token', {client_id: clientId,
        client_secret: appleClientSecret(), code, grant_type: 'authorization_code', redirect_uri: redirect});
      const claims = decodeJwt(data.id_token);
      if (!claims || claims.iss !== 'https://appleid.apple.com' || claims.aud !== clientId ||
          !(claims.exp * 1000 > Date.now()) || !/^[A-Za-z0-9._-]{1,100}$/.test(claims.sub ?? '')) {
        throw new HttpError(401, 'Apple 계정을 확인할 수 없어요.');
      }
      return {uid: 'apple:' + claims.sub, appleRefreshToken: typeof data.refresh_token === 'string' ? data.refresh_token : null};
    }
  }
};

export async function revokeApple(token) {
  if (!providers.apple.ready() || !token) return;
  await postForm('https://appleid.apple.com/auth/revoke', {client_id: process.env.APPLE_SERVICES_ID,
    client_secret: appleClientSecret(), token, token_type_hint: 'refresh_token'}).catch(() => {});
}

function appleClientSecret() {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({alg: 'ES256', kid: process.env.APPLE_KEY_ID}));
  const body = base64url(JSON.stringify({iss: process.env.APPLE_TEAM_ID, iat: now, exp: now + 300,
    aud: 'https://appleid.apple.com', sub: process.env.APPLE_SERVICES_ID}));
  const key = crypto.createPrivateKey(process.env.APPLE_PRIVATE_KEY.replace(/\\n/g, '\n'));
  const signature = crypto.sign('sha256', Buffer.from(header + '.' + body), {key, dsaEncoding: 'ieee-p1363'});
  return header + '.' + body + '.' + base64url(signature);
}

// Google accounts that may open the admin page
export const adminEmails = () => new Set((process.env.ADMIN_EMAILS || contact).toLowerCase().split(',').map(value => value.trim()).filter(Boolean));

export const lifetimes = {stateLifetime, codeLifetime};
export const randomToken = () => base64url(crypto.randomBytes(32));
