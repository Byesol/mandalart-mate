import {mkdir, readdir, readFile, copyFile, writeFile, unlink} from 'node:fs/promises';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

const root = new URL('../', import.meta.url);
const web = new URL('web/', root);
const output = new URL('dist-mobile/', root);
await mkdir(output, {recursive: true});

function origin(value, name) {
  let url;
  try { url = new URL(value); } catch { throw new Error(name + ' must be an HTTPS origin'); }
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    throw new Error(name + ' must be an HTTPS origin');
  }
  return url.origin;
}
const apiUrl = process.env.MANDALART_MATES_API_URL?.trim();
const firebaseFile = process.env.MANDALART_FIREBASE_CONFIG?.trim();
let configuration = null;
if (apiUrl || firebaseFile) {
  if (!apiUrl || !firebaseFile) throw new Error('Set MANDALART_MATES_API_URL and MANDALART_FIREBASE_CONFIG together to build an app with login');
  const raw = JSON.parse(await readFile(firebaseFile, 'utf8'));
  const firebase = {apiKey: raw.apiKey, authDomain: raw.authDomain, projectId: raw.projectId, appId: raw.appId};
  if (!/^[A-Za-z0-9_-]{20,}$/.test(firebase.apiKey ?? '') || !/^[a-z0-9-]+$/.test(firebase.projectId ?? '') ||
      typeof firebase.appId !== 'string' || typeof firebase.authDomain !== 'string') {
    throw new Error('MANDALART_FIREBASE_CONFIG must point to a Firebase web app config JSON');
  }
  configuration = {apiUrl: origin(apiUrl, 'MANDALART_MATES_API_URL'), firebase};
}

const files = await readdir(web, {withFileTypes: true});
const expected = new Set([...files.filter(file => file.isFile()).map(file => file.name), 'native.js']);
const oldFiles = await readdir(output, {withFileTypes: true});
await Promise.all(oldFiles.filter(file => file.isFile() && !expected.has(file.name))
  .map(file => unlink(new URL(file.name, output))));
await Promise.all(files.filter(file => file.isFile() && file.name !== 'index.html')
  .map(file => copyFile(new URL(file.name, web), new URL(file.name, output))));

const html = await readFile(new URL('index.html', web), 'utf8');
const anchor = '<script src="./model.js" defer>';
if (!html.includes(anchor)) throw new Error('Mobile bridge script insertion point is missing');
const embedded = html.replace(anchor, '<script src="./native.js" defer></script>\n  ' + anchor);
await writeFile(new URL('index.html', output), embedded, 'utf8');
await build({
  entryPoints: [fileURLToPath(new URL('native/bridge.js', root))],
  outfile: fileURLToPath(new URL('native.js', output)),
  define: {MANDALART_AUTH_CONFIG: JSON.stringify(configuration)},
  format: 'iife',
  bundle: true,
  minify: true,
  target: 'es2020'
});
