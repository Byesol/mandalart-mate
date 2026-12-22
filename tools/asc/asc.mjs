// Minimal App Store Connect API client. Credentials come from the environment (GitHub Actions secrets).
import crypto from 'node:crypto';
import {readFileSync} from 'node:fs';

const KEY_ID = process.env.ASC_KEY_ID;
const ISSUER = process.env.ASC_ISSUER_ID;
const key = crypto.createPrivateKey(readFileSync(process.env.ASC_KEY_PATH));
const b64 = value => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');

function token() {
  const now = Math.floor(Date.now() / 1000);
  const head = b64({alg: 'ES256', kid: KEY_ID, typ: 'JWT'}) + '.' + b64({iss: ISSUER, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1'});
  return head + '.' + crypto.sign('sha256', Buffer.from(head), {key, dsaEncoding: 'ieee-p1363'}).toString('base64url');
}

export async function api(method, path, body) {
  const response = await fetch('https://api.appstoreconnect.apple.com' + path, {
    method, headers: {Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json'}, body: body ? JSON.stringify(body) : undefined
  });
  const text = await response.text();
  let data;
  try { data = text ? JSON.parse(text) : {}; } catch { data = {raw: text}; }
  if (!response.ok) {
    const error = new Error(method + ' ' + path + ' ' + response.status + ' ' + JSON.stringify(data.errors?.map(x => x.detail || x.title) ?? data).slice(0, 800));
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

export const APP = '6849752161';
export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function versions() {
  return (await api('GET', `/v1/apps/${APP}/appStoreVersions?filter[platform]=IOS&limit=10`)).data;
}

// Replace every screenshot in one display set with the given files, in order.
export async function replaceScreenshots(localizationId, displayType, files) {
  const sets = (await api('GET', `/v1/appStoreVersionLocalizations/${localizationId}/appScreenshotSets`)).data;
  let set = sets.find(item => item.attributes.screenshotDisplayType === displayType);
  if (!set) {
    set = (await api('POST', '/v1/appScreenshotSets', {data: {type: 'appScreenshotSets', attributes: {screenshotDisplayType: displayType},
      relationships: {appStoreVersionLocalization: {data: {type: 'appStoreVersionLocalizations', id: localizationId}}}}})).data;
  }
  const old = (await api('GET', `/v1/appScreenshotSets/${set.id}/appScreenshots`)).data;
  for (const shot of old) await api('DELETE', `/v1/appScreenshots/${shot.id}`);
  for (const file of files) {
    const bytes = readFileSync(file);
    const fileName = file.split('/').pop();
    const created = (await api('POST', '/v1/appScreenshots', {data: {type: 'appScreenshots', attributes: {fileName, fileSize: bytes.length},
      relationships: {appScreenshotSet: {data: {type: 'appScreenshotSets', id: set.id}}}}})).data;
    for (const op of created.attributes.uploadOperations) {
      const headers = Object.fromEntries(op.requestHeaders.map(h => [h.name, h.value]));
      const put = await fetch(op.url, {method: op.method, headers, body: bytes.subarray(op.offset, op.offset + op.length)});
      if (!put.ok) throw new Error('upload part failed ' + put.status);
    }
    await api('PATCH', `/v1/appScreenshots/${created.id}`, {data: {type: 'appScreenshots', id: created.id,
      attributes: {uploaded: true, sourceFileChecksum: crypto.createHash('md5').update(bytes).digest('hex')}}});
    console.log('uploaded', fileName);
  }
  for (let i = 0; i < 30; i++) {
    const shots = (await api('GET', `/v1/appScreenshotSets/${set.id}/appScreenshots`)).data;
    const states = shots.map(s => s.attributes.assetDeliveryState?.state);
    if (states.every(s => s === 'COMPLETE')) return console.log('screenshots complete', states.length);
    if (states.some(s => s === 'FAILED')) throw new Error('screenshot processing failed ' + JSON.stringify(shots.map(s => s.attributes.assetDeliveryState)));
    await sleep(5000);
  }
  console.log('screenshots still processing');
}
