import crypto from 'node:crypto';
import {HttpError} from './auth.js';
import {boardPhotoKey, publicBoards} from './boards.js';

export const photoLimit = 900_000;
const goalPattern = /^(?:[a-z0-9]{8}\/)?(?:core|[0-7]:(?:main|[0-7]))$/;
const codePattern = /^[A-F0-9]{14}$/;
// The nickname is also the unique id mates search for. Compared without upper/lower case.
const handlePattern = /^[가-힣A-Za-z0-9][가-힣A-Za-z0-9_]{1,14}$/;
const handleKey = value => value.normalize('NFC').toLowerCase();
const reserved = new Set(['admin', 'administrator', 'support', 'official', 'mandalart', '관리자', '운영자', '운영팀', '공식', '만다라트', '만다라트메이트']);
const maxRequests = 30;
const cheerOptions = new Set(['heart', 'clap', 'fire']);
const sortedPair = (a, b) => (a < b ? [a, b] : [b, a]);
const linkId = (a, b) => sortedPair(a, b).join('|');
// Firestore document ids cannot contain '/', so the board key separator is stored as '_'.
const postId = (owner, receiver, goal) => owner + '|' + receiver + '|' + goal.replace('/', '_');
const photoKey = (user, goal) => 'goal-photos/' + encodeURIComponent(user) + '/' + goal.replace('/', '_') + '.jpg';

// A built-in sample mate. Anyone (including App Review) can add 데모메이트 (code DE30DE30DE30DE in versions before 1.2) to try the mate feed.
export const demoMate = {uid: 'demo:mate', code: 'DE30DE30DE30DE', name: '데모메이트'};
const DEMO_VERSION = 3;
const demoAreas = [
  ['건강', [['주 3회 30분 러닝', '2026-12-15'], ['밤 12시 전에 자기', null], ['물 하루 2L', '2026-12-08'], ['매일 스트레칭 10분', null], ['건강검진 받기', '2026-11-20']]],
  ['성장', [['한 달에 책 두 권', '2026-12-10'], ['영어 회화 매일 10분', null], ['자격증 하나 따기', null], ['블로그 월 2회 쓰기', '2026-12-01']]],
  ['관계', [['부모님께 주 1회 전화', '2026-12-14'], ['친구 생일 챙기기', null], ['주말 가족 산책', '2026-12-13']]],
  ['일', [['사이드 프로젝트 출시', null], ['매주 업무 회고', '2026-12-12'], ['발표 한 번 도전', null]]],
  ['돈', [['월급 30% 저축', '2026-12-05'], ['가계부 쓰기', null], ['비상금 300만 원', null]]],
  ['취미', [['기타 코드 10개', null], ['새 요리 한 달에 하나', '2026-12-09'], ['사진 전시 가 보기', null]]],
  ['마음', [['감사 일기 3줄', '2026-12-16'], ['명상 5분', null], ['일요일 디지털 디톡스', null]]],
  ['생활', [['아침 7시 기상', null], ['주 1회 방 정리', '2026-12-07'], ['장보기 목록 쓰기', null]]]
];
const demoBlocks = [0, 1, 2, 3, 5, 6, 7, 8];
const demoBoards = [
  ['', '건강하고 단단한 한 해', demoAreas],
  ['demo0002', '첫 마라톤 완주', [
    ['기초 체력', [['주 3회 5km', '2026-12-11'], ['플랭크 3분', null], ['계단 오르기', '2026-12-03']]],
    ['훈련', [['인터벌 주 1회', '2026-12-09'], ['LSD 15km', null], ['페이스 6분대', null]]],
    ['장비', [['러닝화 새로 사기', '2026-11-28'], ['러닝 워치', null]]],
    ['식단', [['단백질 챙기기', null], ['야식 줄이기', '2026-12-15']]],
    ['회복', [['폼롤러 매일', null], ['7시간 자기', '2026-12-12']]],
    ['대회', [['10km 대회 참가', '2026-11-30'], ['하프 신청', null], ['풀코스 신청', null]]],
    ['기록', [['러닝 일지 쓰기', '2026-12-16']]],
    ['동료', [['러닝 크루 가입', '2026-12-02']]]
  ]],
  ['demo0003', '책 50권 읽기', [
    ['소설', [['하루키 장편 3권', '2026-12-04'], ['고전 소설 5권', null]]],
    ['인문', [['사피엔스', '2026-11-25'], ['총균쇠', null]]],
    ['경제', [['돈의 속성', '2026-12-08'], ['투자 기초서 2권', null]]],
    ['자기계발', [['아주 작은 습관의 힘', '2026-12-13']]],
    ['습관', [['매일 30쪽', null], ['출퇴근 독서', '2026-12-10']]],
    ['기록', [['독서 노트 쓰기', null], ['한 줄 서평', '2026-12-14']]],
    ['모임', [['독서 모임 참가', null]]],
    ['환경', [['전자책 리더기', '2026-11-20']]]
  ]]
];
const demoGoals = [];
for (const [key, core, areas] of demoBoards) {
  const prefix = key ? key + '/' : '';
  demoGoals.push([prefix + 'core', core, '중심 목표', 4, null, core]);
  areas.forEach(([area, actions], index) => {
    demoGoals.push([prefix + index + ':main', area, '영역 목표', demoBlocks[index], null, core]);
    actions.forEach(([title, done], position) =>
      demoGoals.push([prefix + index + ':' + position, title, area, demoBlocks[index], done ? done + 'T09:00:00.000Z' : null, core]));
  });
}

export function createMates(db, bucket) {
  const profiles = db.collection('profiles');
  const codes = db.collection('codes');
  const links = db.collection('links');
  const posts = db.collection('posts');
  const handles = db.collection('handles');
  const backups = db.collection('boards');

  async function ensureDemo() {
    await Promise.all([
      profiles.doc(demoMate.uid).set({code: demoMate.code, name: demoMate.name}),
      codes.doc(demoMate.code).set({uid: demoMate.uid}),
      handles.doc(handleKey(demoMate.name)).set({uid: demoMate.uid})
    ]);
  }
  const demoReady = ensureDemo().catch(error => console.error('demo mate setup failed', error));

  async function connectDemo(user) {
    await demoReady;
    const now = new Date().toISOString();
    const [low, high] = sortedPair(user, demoMate.uid);
    const ref = links.doc(linkId(user, demoMate.uid));
    const old = await ref.get();
    const existing = await posts.where('owner', '==', demoMate.uid).where('receiver', '==', user).get();
    const keep = new Set(demoGoals.map(goal => goal[0]));
    const batch = db.batch();
    batch.set(ref, {low, high, members: [low, high], requester: user, status: 'accepted', demoVersion: DEMO_VERSION,
      createdAt: old.exists ? old.get('createdAt') ?? now : now, acceptedAt: old.exists ? old.get('acceptedAt') ?? now : now});
    for (const doc of existing.docs) if (!keep.has(doc.get('goalId'))) batch.delete(doc.ref);
    for (const [goalId, title, area, tint, doneAt, boardTitle] of demoGoals) {
      // merge keeps any cheer the user already sent
      batch.set(posts.doc(postId(demoMate.uid, user, goalId)), {owner: demoMate.uid, receiver: user, goalId, title, area, tint, board: boardTitle,
        doneAt, allowPhoto: false, hasPhoto: false, updatedAt: doneAt ?? now}, {merge: true});
    }
    await batch.commit();
  }

  // Someone the operator has stopped from sharing is invisible to everyone else.
  const visible = doc => doc.exists && doc.get('restricted') !== true;
  const profileData = doc => ({code: doc.get('code'), name: doc.get('name'), handle: doc.get('handle') === true});

  // Someone who has chosen an id shares every goal they have not hidden, read straight from their saved boards.
  // Everyone else (versions before 1.2) still shares only the goals they picked, stored one by one in `posts`.
  // For the first group `posts` only remembers what a mate did with a goal: liked or reported it.
  async function openBoards(owner) {
    const profile = await profiles.doc(owner).get();
    return profile.exists && profile.get('handle') === true ? publicBoards(await backups.doc(owner).get()) : null;
  }

  // Goals can be moved or renamed after a like, so the title is looked for on the same board first, then the cell.
  function resolve(post, goals) {
    const place = goals.find(goal => goal.id === post.goalId);
    if (place?.title === post.title) return place;
    const board = id => (id.includes('/') ? id.split('/')[0] : '');
    return goals.find(goal => board(goal.id) === board(post.goalId) && goal.title === post.title) ?? place;
  }

  async function react(owner, receiver, id, fields) {
    const open = await openBoards(owner);
    if (!open) {
      const ref = posts.doc(postId(owner, receiver, id));
      return db.runTransaction(async tx => {
        const post = await tx.get(ref);
        if (post.exists) tx.update(ref, fields);
        return post.exists ? {title: post.get('title'), hasPhoto: post.get('hasPhoto') === true} : null;
      });
    }
    const goals = open.flatMap(board => board.goals);
    const goal = goals.find(item => item.id === id);
    if (!goal) return null;
    const known = (await posts.where('owner', '==', owner).where('receiver', '==', receiver).get()).docs
      .filter(doc => resolve(doc.data(), goals) === goal);
    const batch = db.batch();
    const value = {owner, receiver, goalId: id, title: goal.title, updatedAt: new Date().toISOString(), ...fields};
    if (known.length) for (const doc of known) batch.update(doc.ref, value);
    else {
      const title = crypto.createHash('sha256').update(goal.title).digest('hex').slice(0, 12);
      batch.set(posts.doc(postId(owner, receiver, id) + '|' + title), {allowPhoto: false, hasPhoto: false, cheer: null, ...value});
    }
    await batch.commit();
    return {title: goal.title, hasPhoto: Boolean(goal.hash)};
  }

  async function ensureProfile(user) {
    const old = await profiles.doc(user).get();
    if (old.exists) return profileData(old);
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = crypto.randomUUID().replaceAll('-', '').slice(0, 14).toUpperCase();
      try {
        return await db.runTransaction(async tx => {
          const current = await tx.get(profiles.doc(user));
          if (current.exists) return profileData(current);
          const taken = await tx.get(codes.doc(code));
          if (taken.exists) throw new Error('code-taken');
          const profile = {code, name: '메이트 ' + code.slice(-4)};
          tx.create(codes.doc(code), {uid: user});
          tx.create(profiles.doc(user), profile);
          return {...profile, handle: false};
        });
      } catch (error) {
        if (error.message !== 'code-taken') throw error;
      }
    }
    throw new HttpError(503, '메이트 코드를 만들지 못했어요. 다시 시도해 주세요.');
  }

  async function profileByCode(code) {
    if (typeof code !== 'string' || !codePattern.test(code)) throw new HttpError(400, '메이트 코드를 확인해 주세요.');
    const entry = await codes.doc(code).get();
    if (!entry.exists) return null;
    const profile = await profiles.doc(entry.get('uid')).get();
    return visible(profile) ? {id: profile.id, ...profileData(profile)} : null;
  }

  async function claimHandle(user, name) {
    const value = typeof name === 'string' ? name.trim().normalize('NFC') : '';
    if (!handlePattern.test(value)) throw new HttpError(400, '아이디는 한글, 영문, 숫자, 밑줄(_)로 2~15자까지 쓸 수 있어요.');
    const key = handleKey(value);
    if (reserved.has(key)) throw new HttpError(409, '쓸 수 없는 아이디예요. 다른 아이디를 골라 주세요.');
    await ensureProfile(user);
    await db.runTransaction(async tx => {
      const ref = profiles.doc(user);
      const [profile, taken] = [await tx.get(ref), await tx.get(handles.doc(key))];
      if (taken.exists && taken.get('uid') !== user) throw new HttpError(409, '이미 쓰고 있는 아이디예요. 다른 아이디를 골라 주세요.');
      const old = profile.get('handle') === true ? handleKey(profile.get('name')) : key;
      if (old !== key) tx.delete(handles.doc(old));
      tx.set(handles.doc(key), {uid: user});
      tx.update(ref, {name: value, handle: true});
    });
  }

  async function profileByHandle(name) {
    const value = typeof name === 'string' ? name.trim().replace(/^@/, '').normalize('NFC') : '';
    if (!handlePattern.test(value)) throw new HttpError(400, '메이트 아이디를 확인해 주세요.');
    const entry = await handles.doc(handleKey(value)).get();
    if (!entry.exists) return null;
    const profile = await profiles.doc(entry.get('uid')).get();
    return visible(profile) ? {id: profile.id, ...profileData(profile)} : null;
  }

  async function accepted(a, b) {
    const link = await links.doc(linkId(a, b)).get();
    return link.exists && link.get('status') === 'accepted';
  }

  async function findMate(user, code) {
    const peer = await profileByCode(code);
    if (!peer || !await accepted(user, peer.id)) throw new HttpError(404, '연결된 메이트를 찾을 수 없어요.');
    return peer;
  }

  async function profilesById(ids) {
    const unique = [...new Set(ids)];
    if (!unique.length) return new Map();
    const docs = await db.getAll(...unique.map(id => profiles.doc(id)));
    return new Map(docs.filter(visible).map(doc => [doc.id, profileData(doc)]));
  }

  const postData = doc => ({...doc.data(), id: doc.get('goalId')});

  async function state(user, retried = false) {
    const profile = await ensureProfile(user);
    if (!retried) {
      const demo = await links.doc(linkId(user, demoMate.uid)).get();
      if (demo.exists && demo.get('status') === 'accepted' && demo.get('demoVersion') !== DEMO_VERSION) {
        await connectDemo(user);
        return state(user, true);
      }
    }
    const [linkDocs, ownDocs, receivedDocs] = await Promise.all([
      links.where('members', 'array-contains', user).get(),
      posts.where('owner', '==', user).get(),
      posts.where('receiver', '==', user).get()
    ]);
    const own = ownDocs.docs.map(postData);
    const stored = receivedDocs.docs.map(postData);
    const visibleLinks = linkDocs.docs.filter(doc => doc.get('status') !== 'blocked');
    const peers = visibleLinks.map(doc => (doc.get('low') === user ? doc.get('high') : doc.get('low')));
    const people = await profilesById([...peers, ...own.map(post => post.receiver), ...stored.map(post => post.owner)]);
    const person = id => ({code: people.get(id).code, name: people.get(id).name});
    const openOwners = visibleLinks.map((doc, index) => (doc.get('status') === 'accepted' ? peers[index] : null)).filter(id => id && people.get(id)?.handle);
    const openDocs = openOwners.length ? await db.getAll(...openOwners.map(id => backups.doc(id))) : [];
    const open = new Map(openDocs.map(doc => [doc.id, publicBoards(doc)]));
    const incoming = stored.filter(post => !open.has(post.owner));
    for (const [owner, list] of open) {
      const goals = list.flatMap(board => board.goals);
      const marks = new Map();
      for (const post of stored) {
        const goal = post.owner === owner && (post.cheer || post.hidden) ? resolve(post, goals) : null;
        if (goal) marks.set(goal, {cheer: marks.get(goal)?.cheer ?? post.cheer ?? null, hidden: marks.get(goal)?.hidden || post.hidden});
      }
      for (const goal of goals) incoming.push({...goal, owner, allowPhoto: true, hasPhoto: Boolean(goal.hash), ...marks.get(goal)});
    }
    const connections = visibleLinks.filter((_, index) => people.has(peers[index])).map(doc => {
      const id = doc.get('low') === user ? doc.get('high') : doc.get('low');
      return {...person(id), ...(open.has(id) ? {boards: open.get(id).map(({key, title, theme}) => ({key, title, theme}))} : {}), status: doc.get('status'),
      outgoing: doc.get('requester') === user ? 1 : 0, createdAt: doc.get('createdAt') ?? null, acceptedAt: doc.get('acceptedAt') ?? null};
    }).sort((a, b) => a.name.localeCompare(b.name) || a.code.localeCompare(b.code));
    // Only versions before 1.2 use this, to know which copies to keep up to date.
    const selected = profile.handle ? [] : own.filter(post => people.has(post.receiver))
      .map(post => ({code: people.get(post.receiver).code, id: post.id, allowPhoto: post.allowPhoto ? 1 : 0}));
    const feed = incoming.filter(post => people.has(post.owner) && !post.hidden)
      .sort((a, b) => (b.doneAt ?? b.updatedAt).localeCompare(a.doneAt ?? a.updatedAt) || a.id.localeCompare(b.id))
      .slice(0, 3000)
      .map(post => ({...person(post.owner), id: post.id, title: post.title, area: post.area, board: post.board ?? null, tint: post.tint,
        doneAt: post.doneAt ?? null, updatedAt: post.updatedAt, hasPhoto: post.allowPhoto && post.hasPhoto ? 1 : 0,
        cheer: post.cheer ?? null}));
    const received = own.filter(post => post.cheer && people.has(post.receiver))
      .sort((a, b) => (b.cheerAt ?? b.updatedAt).localeCompare(a.cheerAt ?? a.updatedAt)).slice(0, 30)
      .map(post => ({...person(post.receiver), id: post.id, title: post.title, cheer: post.cheer, cheerAt: post.cheerAt ?? null}));
    return {profile, connections, selected, posts: feed, received};
  }

  function validateGoal(value) {
    if (!value || typeof value.id !== 'string' || !goalPattern.test(value.id) ||
        typeof value.title !== 'string' || !value.title.trim() || value.title.length > 48 ||
        typeof value.area !== 'string' || value.area.length > 48 ||
        (value.board !== undefined && (typeof value.board !== 'string' || value.board.length > 48)) ||
        !Number.isInteger(value.tint) || value.tint < 0 || value.tint > 8 ||
        (value.doneAt !== null && (typeof value.doneAt !== 'string' || value.doneAt.length > 32 ||
          !Number.isFinite(Date.parse(value.doneAt))))) {
      throw new HttpError(400, '공개할 목표를 확인해 주세요.');
    }
    return value;
  }

  async function storePhoto(user, data) {
    const {id, data: image} = data;
    if (typeof id !== 'string' || !goalPattern.test(id) || typeof image !== 'string' ||
        image.length > photoLimit || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) {
      throw new HttpError(400, 'JPG 사진만 메이트에게 공개할 수 있어요.');
    }
    const bytes = Buffer.from(image.slice(image.indexOf(',') + 1), 'base64');
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new HttpError(400, '사진을 읽을 수 없어요.');
    await bucket.file(photoKey(user, id)).save(bytes, {contentType: 'image/jpeg', resumable: false});
  }

  async function board(user, code) {
    const peer = await findMate(user, code);
    if (peer.handle && peer.id !== demoMate.uid) {
      const {posts: feed} = await state(user);
      return {name: peer.name, posts: feed.filter(post => post.code === peer.code)};
    }
    const docs = await posts.where('owner', '==', peer.id).where('receiver', '==', user).get();
    return {name: peer.name, posts: docs.docs.map(postData).sort((a, b) => a.id.localeCompare(b.id))
      .map(post => ({id: post.id, title: post.title, area: post.area, board: post.board ?? null, tint: post.tint, doneAt: post.doneAt ?? null,
        updatedAt: post.updatedAt, hasPhoto: post.allowPhoto && post.hasPhoto ? 1 : 0}))};
  }

  async function photo(user, code, id) {
    const owner = await findMate(user, code);
    if (typeof id !== 'string' || !goalPattern.test(id)) throw new HttpError(404, '공개된 사진이 없어요.');
    const open = await openBoards(owner.id);
    let key = photoKey(owner.id, id);
    if (open) {
      const goal = open.flatMap(board => board.goals).find(item => item.id === id);
      if (!goal?.hash) throw new HttpError(404, '공개된 사진이 없어요.');
      key = boardPhotoKey(owner.id, goal.hash);
    } else {
      const post = await posts.doc(postId(owner.id, user, id)).get();
      if (!post.exists || !post.get('allowPhoto') || !post.get('hasPhoto')) throw new HttpError(404, '공개된 사진이 없어요.');
    }
    try {
      const [bytes] = await bucket.file(key).download();
      return bytes;
    } catch (error) {
      if (error.code === 404) throw new HttpError(404, '사진을 찾을 수 없어요.');
      throw error;
    }
  }

  async function sharing(user, data) {
    const peer = await findMate(user, data.code);
    if (!Array.isArray(data.goals) || data.goals.length > 730) throw new HttpError(400, '선택한 목표를 확인해 주세요.');
    const goals = data.goals.map(validateGoal);
    const ids = new Set(goals.map(goal => goal.id));
    if (ids.size !== goals.length) throw new HttpError(400, '목표가 중복되었어요.');
    const now = new Date().toISOString();
    await db.runTransaction(async tx => {
      const link = await tx.get(links.doc(linkId(user, peer.id)));
      if (!link.exists || link.get('status') !== 'accepted') throw new HttpError(404, '연결된 메이트를 찾을 수 없어요.');
      const old = await tx.get(posts.where('owner', '==', user).where('receiver', '==', peer.id));
      const existing = new Set();
      for (const doc of old.docs) {
        if (ids.has(doc.get('goalId'))) existing.add(doc.get('goalId'));
        else tx.delete(doc.ref);
      }
      for (const goal of goals) {
        const fields = {owner: user, receiver: peer.id, goalId: goal.id, title: goal.title, area: goal.area, board: goal.board ?? null,
          tint: goal.tint, doneAt: goal.doneAt, allowPhoto: goal.allowPhoto === true, hasPhoto: goal.hasPhoto === true,
          updatedAt: now};
        const ref = posts.doc(postId(user, peer.id, goal.id));
        if (existing.has(goal.id)) tx.update(ref, fields);
        else tx.set(ref, {...fields, cheer: null});
      }
    });
  }

  async function updateGoal(user, data) {
    const id = data.goal ? validateGoal(data.goal).id : data.id;
    if (typeof id !== 'string' || !goalPattern.test(id)) throw new HttpError(400, '목표를 확인해 주세요.');
    const docs = await posts.where('owner', '==', user).where('goalId', '==', id).get();
    const batch = db.batch();
    const now = new Date().toISOString();
    for (const doc of docs.docs) {
      if (!data.goal) batch.delete(doc.ref);
      else batch.update(doc.ref, {title: data.goal.title, area: data.goal.area, board: data.goal.board ?? null, tint: data.goal.tint,
        doneAt: data.goal.doneAt, hasPhoto: data.goal.hasPhoto === true, updatedAt: now});
    }
    await batch.commit();
  }

  async function removePairPosts(a, b) {
    const [one, two] = await Promise.all([
      posts.where('owner', '==', a).where('receiver', '==', b).get(),
      posts.where('owner', '==', b).where('receiver', '==', a).get()
    ]);
    return [...one.docs, ...two.docs];
  }

  async function block(user, peerId) {
    const [low, high] = sortedPair(user, peerId);
    const batch = db.batch();
    for (const doc of await removePairPosts(user, peerId)) batch.delete(doc.ref);
    batch.set(links.doc(linkId(user, peerId)), {low, high, members: [low, high], requester: user, blocker: user, status: 'blocked'});
    await batch.commit();
  }

  async function update(user, route, data) {
    if (route !== 'remove') {
      const own = await profiles.doc(user).get();
      if (own.exists && !visible(own)) throw new HttpError(403, '메이트 기능 이용이 제한되었어요. 설정의 문의하기로 연락해 주세요.');
    }
    if (route === 'handle') return claimHandle(user, data.name);
    if (['sharing', 'goal', 'photo', 'profile'].includes(route) && (await ensureProfile(user)).handle) {
      // An older version on another device of someone who already moved to ids.
      if (route === 'profile') return claimHandle(user, data.name);
      if (route === 'sharing') throw new HttpError(400, '공개 설정은 최신 버전 앱에서 바꿔 주세요.');
      return;
    }
    if (route === 'sharing') return sharing(user, data);
    if (route === 'goal') return updateGoal(user, data);
    if (route === 'photo') return storePhoto(user, data);
    if (route === 'profile') {
      if (typeof data.name !== 'string' || !data.name.trim() || data.name.trim().length > 20) {
        throw new HttpError(400, '닉네임을 1~20자로 입력해 주세요.');
      }
      const taken = /[/]|^\.{1,2}$|^__/.test(data.name.trim()) ? null : await handles.doc(handleKey(data.name.trim())).get();
      if (taken?.exists) throw new HttpError(409, '이미 쓰고 있는 이름이에요. 다른 이름을 골라 주세요.');
      await profiles.doc(user).update({name: data.name.trim()});
      return;
    }
    if (route === 'request') {
      await ensureProfile(user);
      // `code` is how versions before 1.2 ask.
      const peer = data.handle === undefined ? await profileByCode(data.code) : await profileByHandle(data.handle);
      if (!peer) throw new HttpError(404, data.handle === undefined ? '메이트 코드를 찾을 수 없어요.' : '그런 아이디를 쓰는 메이트가 없어요.');
      if (peer.id === user) throw new HttpError(400, data.handle === undefined ? '내 코드는 등록할 수 없어요.' : '내 아이디로는 요청할 수 없어요.');
      const ref = links.doc(linkId(user, peer.id));
      const existing = await ref.get();
      if (existing.exists && existing.get('status') === 'blocked') {
        // Only the person who blocked can reconnect; a blocked person's request is silently ignored.
        if (existing.get('blocker') !== user) return;
        await ref.delete();
      }
      if (peer.id === demoMate.uid) return connectDemo(user);
      // Ids can be guessed, unlike codes, so one person cannot flood others with requests.
      const waiting = await links.where('members', 'array-contains', user).get();
      if (waiting.docs.filter(doc => doc.get('status') === 'pending' && doc.get('requester') === user).length >= maxRequests) {
        throw new HttpError(429, '응답을 기다리는 요청이 너무 많아요. 먼저 보낸 요청의 답을 기다려 주세요.');
      }
      const [low, high] = sortedPair(user, peer.id);
      try {
        await ref.create({low, high, members: [low, high], requester: user, status: 'pending', createdAt: new Date().toISOString()});
      } catch (error) {
        if (error.code !== 6) throw error;
      }
      return;
    }
    if (route === 'respond' || route === 'remove') {
      const peer = await profileByCode(data.code);
      if (!peer) throw new HttpError(404, '메이트를 찾을 수 없어요.');
      const ref = links.doc(linkId(user, peer.id));
      if (route === 'remove') {
        const link = await ref.get();
        if (link.exists && link.get('status') === 'blocked' && link.get('blocker') !== user) return;
        const batch = db.batch();
        batch.delete(ref);
        for (const doc of await removePairPosts(user, peer.id)) batch.delete(doc.ref);
        await batch.commit();
        return;
      }
      await db.runTransaction(async tx => {
        const link = await tx.get(ref);
        if (!link.exists || link.get('requester') !== peer.id || link.get('status') !== 'pending') return;
        if (data.accept === true) tx.update(ref, {status: 'accepted', acceptedAt: new Date().toISOString()});
        else tx.delete(ref);
      });
      return;
    }
    if (route === 'report') {
      const peer = await findMate(user, data.code);
      const reasons = new Set(['abuse', 'sexual', 'violence', 'spam', 'other']);
      if (typeof data.id !== 'string' || !goalPattern.test(data.id) || !reasons.has(data.reason)) throw new HttpError(400, '신고 내용을 확인해 주세요.');
      // The reported post disappears from the reporter's feed right away.
      const post = await react(peer.id, user, data.id, {hidden: true});
      await db.collection('reports').add({reporter: user, owner: peer.id, goalId: data.id, reason: data.reason,
        title: post?.title ?? null, hasPhoto: post?.hasPhoto ?? false,
        block: data.block === true, createdAt: new Date().toISOString(), status: 'open'});
      console.error('MATE_REPORT', JSON.stringify({owner: peer.id, goalId: data.id, reason: data.reason, block: data.block === true}));
      if (data.block === true) await block(user, peer.id);
      return;
    }
    if (route === 'block') {
      const peer = await profileByCode(data.code);
      if (!peer || peer.id === user) throw new HttpError(404, '메이트를 찾을 수 없어요.');
      await block(user, peer.id);
      return;
    }
    if (route === 'cheer') {
      const peer = await findMate(user, data.code);
      if (typeof data.id !== 'string' || !goalPattern.test(data.id) || (data.cheer !== null && !cheerOptions.has(data.cheer))) {
        throw new HttpError(400, '응원을 확인해 주세요.');
      }
      await react(peer.id, user, data.id, {cheer: data.cheer, cheerAt: data.cheer ? new Date().toISOString() : null});
      return;
    }
    throw new HttpError(404, '요청한 기능을 찾을 수 없어요.');
  }

  async function deleteAccount(user) {
    const profile = await profiles.doc(user).get();
    const reports = db.collection('reports');
    const found = await Promise.all([
      posts.where('owner', '==', user).get(),
      posts.where('receiver', '==', user).get(),
      links.where('members', 'array-contains', user).get(),
      reports.where('reporter', '==', user).get(),
      reports.where('owner', '==', user).get()
    ]);
    const refs = found.flatMap(result => result.docs).map(doc => doc.ref);
    if (profile.exists) refs.push(codes.doc(profile.get('code')), profile.ref);
    if (profile.get('handle') === true) refs.push(handles.doc(handleKey(profile.get('name'))));
    for (let index = 0; index < refs.length; index += 400) {
      const batch = db.batch();
      for (const ref of refs.slice(index, index + 400)) batch.delete(ref);
      await batch.commit();
    }
    await bucket.deleteFiles({prefix: 'goal-photos/' + encodeURIComponent(user) + '/'});
  }

  return {state, board, photo, update, deleteAccount};
}
