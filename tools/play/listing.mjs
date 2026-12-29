// Fills in the Google Play store listing (name, texts, icon, feature graphic, phone screenshots) from
// docs/play-store.ko.md and store-assets/play. It changes nothing else and releases nothing.
// DRY=1 only checks the texts and files. Needs PLAY_TOKEN, a short-lived token for the Play service account.
import {readdirSync, readFileSync} from 'node:fs';

const APP = 'io.github.byesol.mandalartmate', LANGUAGE = 'ko-KR';
const doc = readFileSync('docs/play-store.ko.md', 'utf8');
const quote = heading => {
  const lines = doc.slice(doc.indexOf(heading)).split('\n').slice(1);
  const start = lines.findIndex(line => line.startsWith('>'));
  const end = lines.findIndex((line, index) => index > start && !line.startsWith('>'));
  return lines.slice(start, end).map(line => line.replace(/^> ?/, '')).join('\n').trim();
};
const listing = {
  language: LANGUAGE,
  title: doc.match(/^\| 앱 이름 \| (.+) \|$/m)[1],
  shortDescription: quote('**간단한 설명'),
  fullDescription: quote('**자세한 설명')
};
for (const [field, limit] of [['title', 30], ['shortDescription', 80], ['fullDescription', 4000]]) {
  const length = listing[field].length;
  if (!length || length > limit) throw new Error(`${field} is ${length} characters, limit ${limit}`);
  console.log(field, length + '/' + limit, JSON.stringify(listing[field].slice(0, 60)));
}
const dir = 'store-assets/play/';
const images = {
  icon: ['icon-512.png'], featureGraphic: ['feature-graphic-1024x500.png'],
  phoneScreenshots: readdirSync(dir).filter(name => /^android-\d.*\.png$/.test(name)).sort()
};
if (images.phoneScreenshots.length < 2 || images.phoneScreenshots.length > 8) throw new Error('Play takes 2 to 8 screenshots');
console.log(images);
if (process.env.DRY) process.exit(0);

const root = 'https://androidpublisher.googleapis.com';
async function api(method, path, body, type = 'application/json') {
  const response = await fetch(root + path, {method, headers: {Authorization: 'Bearer ' + process.env.PLAY_TOKEN, ...(body ? {'Content-Type': type} : {})},
    body: body && type === 'application/json' ? JSON.stringify(body) : body});
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${path.split('?')[0]} ${response.status} ${text.slice(0, 600)}`);
  return text ? JSON.parse(text) : {};
}
const base = `/androidpublisher/v3/applications/${APP}/edits`;
// Turning on the API or a permission takes Google a few minutes
async function open() {
  for (let left = 12; ; left--) {
    try { return (await api('POST', base, {})).id; } catch (error) {
      if (!left || !/ 40[13] /.test(error.message)) throw error;
      console.log('not allowed yet:', (error.message.match(/"message": "([^"]{0,140})/) ?? [])[1]);
      await new Promise(resolve => setTimeout(resolve, 30000));
    }
  }
}
const edit = await open(); // nothing is saved until the edit is committed
for (const track of (await api('GET', `${base}/${edit}/tracks`)).tracks ?? []) {
  for (const release of track.releases ?? []) console.log('track', track.track, release.name, release.versionCodes, release.status);
}
for (const old of (await api('GET', `${base}/${edit}/listings`)).listings ?? []) console.log('before', old.language, old.title, '/', old.shortDescription);
await api('PUT', `${base}/${edit}/listings/${LANGUAGE}`, listing);
for (const [kind, files] of Object.entries(images)) {
  await api('DELETE', `${base}/${edit}/listings/${LANGUAGE}/${kind}`);
  for (const file of files) await api('POST', `/upload${base}/${edit}/listings/${LANGUAGE}/${kind}?uploadType=media`, readFileSync(dir + file), 'image/png');
  console.log('uploaded', kind, files.length);
}
try {
  await api('POST', `${base}/${edit}:commit`);
} catch (error) {
  if (!error.message.includes('changesNotSentForReview')) throw error;
  await api('POST', `${base}/${edit}:commit?changesNotSentForReview=true`);
}
// Read it back from a new edit
const check = (await api('POST', base, {})).id;
const saved = await api('GET', `${base}/${check}/listings/${LANGUAGE}`);
for (const field of ['title', 'shortDescription', 'fullDescription']) if (saved[field] !== listing[field]) throw new Error(field + ' was not saved');
for (const [kind, files] of Object.entries(images)) {
  const count = ((await api('GET', `${base}/${check}/listings/${LANGUAGE}/${kind}`)).images ?? []).length;
  if (count !== files.length) throw new Error(`${kind}: ${count} saved, ${files.length} expected`);
}
await api('DELETE', `${base}/${check}`);
console.log('SAVED', saved.title);
