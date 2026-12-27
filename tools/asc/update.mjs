// Prepare and submit an App Store update: new version, what's new, screenshots, build, review details, submission.
import {readdirSync, readFileSync} from 'node:fs';
import {api, APP, replaceScreenshots, sleep, versions} from './asc.mjs';

const VERSION = process.env.VERSION ?? '1.0.1';
const BUILD = process.env.BUILD ?? '14';
const whatsNew = `• 만다라트 메이트의 이름이 만다메로 바뀌었어요. 기록은 그대로예요.
• 만다라트를 목표, 기록, 정리 세 가지로 시작할 수 있어요
• 기록: 운동처럼 반복하는 일을 사진과 날짜로 64칸에 채워요
• 정리: 주제 하나에서 생각을 여덟 갈래로 펼쳐요
• 칸을 누르면 메뉴가 열리고, 꾹 눌러 끌면 위치가 바뀌어요
• 색 테마 8가지와 완료율, 갈래 선 표시를 고를 수 있어요
• 요청과 좋아요를 모아 보는 알림이 생겼어요
• 코드 대신 아이디로 메이트를 추가해요
• 연결된 메이트에게 만다라트가 기본으로 공개되고, 만다라트나 칸마다 숨길 수 있어요`;
// The same text as on Google Play
const description = readFileSync('docs/play-store.ko.md', 'utf8').split('**자세한 설명**')[1].split('\n| ')[0].trim()
  .split('\n').map(line => line.replace(/^> ?/, '')).join('\n');
const name = '만다메: 만다라트 목표 계획표, 습관, 할일, 마인드맵';
const subtitle = '자기계발 루틴부터 오운완까지 만다라트에 채워요';
const keywords = '메이트,플래너,기록,생각정리,다이어리,일기,새해,다짐,버킷리스트,브레인스토밍,갓생,동기부여,체크리스트,운동,공부,독서,다이어트,달성,관리,챌린지,인증,친구,응원,mandalart';
const promotionalText = '새해 목표, 올해는 만다라트로 세워 보세요. 가운데에 목표 하나를 적고 여덟 갈래로 나누면, 오늘 할 일이 보여요.';
const notes = `[개인 만다라트] 9×9 만다라트, 여러 만다라트, 목표 영역 체크리스트, 완료 기록, 사진 첨부는 로그인 없이 모두 사용할 수 있습니다(이 경우 기기에만 저장). 새 만다라트는 목표, 기록, 정리 예시 중에서 골라 시작합니다. 홈의 칸을 누르면 완료·수정 등의 메뉴가 열리고, 길게 눌러 끌면 위치가 바뀝니다.

[클라우드 저장] 로그인하면 만다라트(사진 포함)가 서버에 자동 백업되고 같은 계정의 다른 기기와 동기화됩니다. 설정(톱니바퀴) > 클라우드 저장에서 확인할 수 있습니다.

[메이트 기능 테스트 방법]
1) 메이트 탭에서 Sign in with Apple(또는 Google)로 로그인합니다. 데모 계정은 필요 없습니다. 이어서 사용할 아이디(닉네임)를 정합니다.
2) "추가"에서 아이디 데모메이트 를 입력하면 만다라트 3개를 가진 예시 메이트와 즉시 연결되어, 만다라트 보기·좋아요·신고·차단을 확인할 수 있습니다.

[공개 범위]
서로 수락해 연결된 메이트에게만 목표가 보입니다. 아이디를 정하는 화면에서 기본 공개임을 안내하며, 만다라트 메뉴와 칸 메뉴에서 언제든 숨길 수 있습니다.

[사용자 생성 콘텐츠 관리 - 가이드라인 1.2]
- 로그인 화면에서 이용약관(무관용 원칙)과 개인정보처리방침 동의를 안내합니다.
- 메이트의 목표를 누르면 나오는 상세 창에 "신고"가 있으며, 신고한 콘텐츠는 즉시 신고자 화면에서 숨겨집니다.
- 메이트 화면의 "차단" 또는 신고 시 차단 선택으로 사용자를 차단할 수 있고, 차단된 사용자는 다시 요청할 수 없습니다.
- 신고는 운영자에게 이메일로 즉시 알림이 가며 24시간 안에 조치합니다.

[계정 삭제 - 가이드라인 5.1.1(v)]
설정(톱니바퀴) → "계정 삭제(탈퇴)". 서버의 만다라트·사진·메이트 정보를 즉시 삭제하고 Sign in with Apple 토큰을 해지합니다.`;

async function withdraw(version) {
  if (!['WAITING_FOR_REVIEW', 'READY_FOR_REVIEW'].includes(version.attributes.appStoreState)) return;
  const subs = (await api('GET', `/v1/reviewSubmissions?filter[app]=${APP}&filter[platform]=IOS&limit=20`)).data
    .filter(s => s.attributes.state === 'WAITING_FOR_REVIEW');
  for (const s of subs) {
    await api('PATCH', `/v1/reviewSubmissions/${s.id}`, {data: {type: 'reviewSubmissions', id: s.id, attributes: {canceled: true}}});
    console.log('review submission canceled to swap the build', s.id);
  }
  for (let i = 0; i < 40; i++) {
    const state = (await api('GET', `/v1/appStoreVersions/${version.id}`)).data.attributes.appStoreState;
    if (!['WAITING_FOR_REVIEW', 'READY_FOR_REVIEW'].includes(state) || !subs.length) { console.log('version state now', state); break; }
    await sleep(10000);
  }
}

// 1) the new version
let list = await versions();
let version = list.find(v => v.attributes.versionString === VERSION);
// Apple allows one unreleased version at a time: an earlier one still waiting is withdrawn and becomes this version.
const waiting = version ? null : list.find(v => ['WAITING_FOR_REVIEW', 'READY_FOR_REVIEW', 'PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY']
  .includes(v.attributes.appStoreState));
for (const v of list) console.log('found', v.attributes.versionString, v.attributes.appStoreState);
if (!version && list.some(v => ['IN_REVIEW', 'PENDING_DEVELOPER_RELEASE', 'PENDING_APPLE_RELEASE', 'PROCESSING_FOR_APP_STORE'].includes(v.attributes.appStoreState))) {
  throw new Error('an earlier version is in review or about to be released: leave it and run this again later');
}
if (waiting) {
  await withdraw(waiting);
  version = (await api('PATCH', `/v1/appStoreVersions/${waiting.id}`, {data: {type: 'appStoreVersions', id: waiting.id, attributes: {versionString: VERSION}}})).data;
  console.log('renamed', waiting.attributes.versionString, 'to', VERSION);
}
if (!version) {
  version = (await api('POST', '/v1/appStoreVersions', {data: {type: 'appStoreVersions',
    attributes: {platform: 'IOS', versionString: VERSION, releaseType: 'AFTER_APPROVAL'},
    relationships: {app: {data: {type: 'apps', id: APP}}}}})).data;
  console.log('created version', VERSION);
} else console.log('version exists', VERSION, version.attributes.appStoreState);
await withdraw(version);

// the name and subtitle belong to the app, not to the version; only an editable record accepts changes
const infos = (await api('GET', `/v1/apps/${APP}/appInfos`)).data;
const info = infos.find(i => !['READY_FOR_DISTRIBUTION', 'READY_FOR_SALE', 'REPLACED_WITH_NEW_INFO'].includes(i.attributes.state ?? i.attributes.appStoreState));
if (!info) throw new Error('no editable app info: ' + JSON.stringify(infos.map(i => i.attributes)));
for (const loc of (await api('GET', `/v1/appInfos/${info.id}/appInfoLocalizations`)).data) {
  console.log('previous name', loc.attributes.locale, loc.attributes.name, '/', loc.attributes.subtitle);
  const saved = (await api('PATCH', `/v1/appInfoLocalizations/${loc.id}`, {data: {type: 'appInfoLocalizations', id: loc.id, attributes: {name, subtitle}}})).data;
  console.log('name set', saved.attributes.name, '/', saved.attributes.subtitle);
}

// 2) what's new + screenshots for every localization (ko)
const locs = (await api('GET', `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data;
for (const loc of locs) {
  console.log('previous description', JSON.stringify(loc.attributes.description), 'keywords', loc.attributes.keywords);
  await api('PATCH', `/v1/appStoreVersionLocalizations/${loc.id}`, {data: {type: 'appStoreVersionLocalizations', id: loc.id, attributes: {whatsNew, description, keywords, promotionalText}}});
  console.log('whatsNew set', loc.attributes.locale);
  const dir = 'store-assets/app-store';
  const files = readdirSync(dir).filter(name => name.endsWith('.png')).sort().map(name => dir + '/' + name);
  await replaceScreenshots(loc.id, 'APP_IPHONE_67', files);
}

// build 0: only fill in the texts and pictures, submit nothing
if (BUILD === '0') { console.log('texts and pictures saved, nothing submitted'); process.exit(0); }

// 3) wait for the build and attach it
let build;
for (let i = 0; i < 90; i++) {
  const builds = (await api('GET', `/v1/builds?filter[app]=${APP}&filter[version]=${BUILD}&filter[preReleaseVersion.version]=${VERSION}&limit=1`)).data;
  build = builds[0];
  if (build?.attributes.processingState === 'VALID') break;
  console.log('waiting for build', BUILD, build?.attributes.processingState ?? 'not uploaded yet');
  await sleep(30000);
}
if (build?.attributes.processingState !== 'VALID') throw new Error('build ' + BUILD + ' not ready');
await api('PATCH', `/v1/appStoreVersions/${version.id}/relationships/build`, {data: {type: 'builds', id: build.id}});
console.log('build attached', BUILD);

// 4) review details
const attributes = {contactFirstName: '승주', contactLastName: '백', contactPhone: '+821090145967', contactEmail: 'bsj5967@gmail.com', demoAccountRequired: false, notes};
const detail = (await api('GET', `/v1/appStoreVersions/${version.id}/appStoreReviewDetail`).catch(() => null))?.data;
if (detail) await api('PATCH', `/v1/appStoreReviewDetails/${detail.id}`, {data: {type: 'appStoreReviewDetails', id: detail.id, attributes}});
else await api('POST', '/v1/appStoreReviewDetails', {data: {type: 'appStoreReviewDetails', attributes,
  relationships: {appStoreVersion: {data: {type: 'appStoreVersions', id: version.id}}}}});
console.log('review detail set');

// 5) submit for review
const open = (await api('GET', `/v1/reviewSubmissions?filter[app]=${APP}&filter[platform]=IOS&limit=20`)).data
  .filter(s => ['READY_FOR_REVIEW', 'UNRESOLVED_ISSUES'].includes(s.attributes.state));
let submission = open[0] ?? (await api('POST', '/v1/reviewSubmissions', {data: {type: 'reviewSubmissions', attributes: {platform: 'IOS'},
  relationships: {app: {data: {type: 'apps', id: APP}}}}})).data;
const items = (await api('GET', `/v1/reviewSubmissions/${submission.id}/items?include=appStoreVersion`)).data;
if (!items.some(item => item.relationships?.appStoreVersion?.data?.id === version.id)) {
  try {
    await api('POST', '/v1/reviewSubmissionItems', {data: {type: 'reviewSubmissionItems', relationships: {
      reviewSubmission: {data: {type: 'reviewSubmissions', id: submission.id}}, appStoreVersion: {data: {type: 'appStoreVersions', id: version.id}}}}});
  } catch (error) {
    console.log(JSON.stringify(error.data, null, 1).slice(0, 3000));
    throw error;
  }
}
const done = (await api('PATCH', `/v1/reviewSubmissions/${submission.id}`, {data: {type: 'reviewSubmissions', id: submission.id, attributes: {submitted: true}}})).data;
console.log('SUBMITTED', VERSION, 'build', BUILD, done.attributes.state);

// 6) also offer this build to external TestFlight testers (fails quietly while another beta review is open)
try {
  const groups = (await api('GET', `/v1/apps/${APP}/betaGroups?limit=50`)).data;
  const group = groups.find(g => !g.attributes.isInternalGroup && g.attributes.name === '외부 테스터');
  if (group) {
    await api('POST', `/v1/betaGroups/${group.id}/relationships/builds`, {data: [{type: 'builds', id: build.id}]});
    const beta = await api('POST', '/v1/betaAppReviewSubmissions', {data: {type: 'betaAppReviewSubmissions',
      relationships: {build: {data: {type: 'builds', id: build.id}}}}});
    console.log('external beta review', beta.data.attributes.betaReviewState);
  }
} catch (error) { console.log('external beta skipped:', error.message.slice(0, 200)); }
