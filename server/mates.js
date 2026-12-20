import crypto from 'node:crypto';
import {HttpError} from './auth.js';

export const photoLimit = 900_000;
const goalPattern = /^(core|[0-7]:(main|[0-7]))$/;
const codePattern = /^[A-F0-9]{14}$/;
const cheerOptions = new Set(['heart', 'clap', 'fire']);
const sortedPair = (a, b) => (a < b ? [a, b] : [b, a]);
const linkId = (a, b) => sortedPair(a, b).join('|');
const postId = (owner, receiver, goal) => owner + '|' + receiver + '|' + goal;
const photoKey = (user, goal) => 'goal-photos/' + encodeURIComponent(user) + '/' + goal + '.jpg';

export function createMates(db, bucket) {
  const profiles = db.collection('profiles');
  const codes = db.collection('codes');
  const links = db.collection('links');
  const posts = db.collection('posts');

  async function ensureProfile(user) {
    const old = await profiles.doc(user).get();
    if (old.exists) return {code: old.get('code'), name: old.get('name')};
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = crypto.randomUUID().replaceAll('-', '').slice(0, 14).toUpperCase();
      try {
        return await db.runTransaction(async tx => {
          const current = await tx.get(profiles.doc(user));
          if (current.exists) return {code: current.get('code'), name: current.get('name')};
          const taken = await tx.get(codes.doc(code));
          if (taken.exists) throw new Error('code-taken');
          const profile = {code, name: '메이트 ' + code.slice(-4)};
          tx.create(codes.doc(code), {uid: user});
          tx.create(profiles.doc(user), profile);
          return profile;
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
    return profile.exists ? {id: profile.id, code: profile.get('code'), name: profile.get('name')} : null;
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
    return new Map(docs.filter(doc => doc.exists).map(doc => [doc.id, {code: doc.get('code'), name: doc.get('name')}]));
  }

  const postData = doc => ({...doc.data(), id: doc.get('goalId')});

  async function state(user) {
    const profile = await ensureProfile(user);
    const [linkDocs, ownDocs, receivedDocs] = await Promise.all([
      links.where('members', 'array-contains', user).get(),
      posts.where('owner', '==', user).get(),
      posts.where('receiver', '==', user).get()
    ]);
    const own = ownDocs.docs.map(postData);
    const incoming = receivedDocs.docs.map(postData);
    const peers = linkDocs.docs.map(doc => (doc.get('low') === user ? doc.get('high') : doc.get('low')));
    const people = await profilesById([...peers, ...own.map(post => post.receiver), ...incoming.map(post => post.owner)]);
    const connections = linkDocs.docs.map((doc, index) => ({...people.get(peers[index]), status: doc.get('status'),
      outgoing: doc.get('requester') === user ? 1 : 0})).filter(item => item.code)
      .sort((a, b) => a.name.localeCompare(b.name) || a.code.localeCompare(b.code));
    const selected = own.filter(post => people.has(post.receiver))
      .map(post => ({code: people.get(post.receiver).code, id: post.id, allowPhoto: post.allowPhoto ? 1 : 0}));
    const feed = incoming.filter(post => people.has(post.owner))
      .sort((a, b) => (b.doneAt ?? b.updatedAt).localeCompare(a.doneAt ?? a.updatedAt) || a.id.localeCompare(b.id))
      .slice(0, 160)
      .map(post => ({...people.get(post.owner), id: post.id, title: post.title, area: post.area, tint: post.tint,
        doneAt: post.doneAt ?? null, updatedAt: post.updatedAt, hasPhoto: post.allowPhoto && post.hasPhoto ? 1 : 0,
        cheer: post.cheer ?? null}));
    const received = own.filter(post => post.cheer && people.has(post.receiver))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 20)
      .map(post => ({...people.get(post.receiver), title: post.title, cheer: post.cheer}));
    return {profile, connections, selected, posts: feed, received};
  }

  function validateGoal(value) {
    if (!value || typeof value.id !== 'string' || !goalPattern.test(value.id) ||
        typeof value.title !== 'string' || !value.title.trim() || value.title.length > 48 ||
        typeof value.area !== 'string' || value.area.length > 48 ||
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
    const docs = await posts.where('owner', '==', peer.id).where('receiver', '==', user).get();
    return {name: peer.name, posts: docs.docs.map(postData).sort((a, b) => a.id.localeCompare(b.id))
      .map(post => ({id: post.id, title: post.title, area: post.area, tint: post.tint, doneAt: post.doneAt ?? null,
        updatedAt: post.updatedAt, hasPhoto: post.allowPhoto && post.hasPhoto ? 1 : 0}))};
  }

  async function photo(user, code, id) {
    const owner = await findMate(user, code);
    if (typeof id !== 'string' || !goalPattern.test(id)) throw new HttpError(404, '공개된 사진이 없어요.');
    const post = await posts.doc(postId(owner.id, user, id)).get();
    if (!post.exists || !post.get('allowPhoto') || !post.get('hasPhoto')) throw new HttpError(404, '공개된 사진이 없어요.');
    try {
      const [bytes] = await bucket.file(photoKey(owner.id, id)).download();
      return bytes;
    } catch (error) {
      if (error.code === 404) throw new HttpError(404, '사진을 찾을 수 없어요.');
      throw error;
    }
  }

  async function sharing(user, data) {
    const peer = await findMate(user, data.code);
    if (!Array.isArray(data.goals) || data.goals.length > 73) throw new HttpError(400, '선택한 목표를 확인해 주세요.');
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
        const fields = {owner: user, receiver: peer.id, goalId: goal.id, title: goal.title, area: goal.area,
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
      else batch.update(doc.ref, {title: data.goal.title, area: data.goal.area, tint: data.goal.tint,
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

  async function update(user, route, data) {
    if (route === 'sharing') return sharing(user, data);
    if (route === 'goal') return updateGoal(user, data);
    if (route === 'photo') return storePhoto(user, data);
    if (route === 'profile') {
      if (typeof data.name !== 'string' || !data.name.trim() || data.name.trim().length > 20) {
        throw new HttpError(400, '닉네임을 1~20자로 입력해 주세요.');
      }
      await ensureProfile(user);
      await profiles.doc(user).update({name: data.name.trim()});
      return;
    }
    if (route === 'request') {
      await ensureProfile(user);
      const peer = await profileByCode(data.code);
      if (!peer) throw new HttpError(404, '메이트 코드를 찾을 수 없어요.');
      if (peer.id === user) throw new HttpError(400, '내 코드는 등록할 수 없어요.');
      const [low, high] = sortedPair(user, peer.id);
      try {
        await links.doc(linkId(user, peer.id)).create({low, high, members: [low, high], requester: user, status: 'pending'});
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
        const batch = db.batch();
        batch.delete(ref);
        for (const doc of await removePairPosts(user, peer.id)) batch.delete(doc.ref);
        await batch.commit();
        return;
      }
      await db.runTransaction(async tx => {
        const link = await tx.get(ref);
        if (!link.exists || link.get('requester') !== peer.id || link.get('status') !== 'pending') return;
        if (data.accept === true) tx.update(ref, {status: 'accepted'});
        else tx.delete(ref);
      });
      return;
    }
    if (route === 'report') {
      const peer = await findMate(user, data.code);
      const reasons = new Set(['abuse', 'sexual', 'violence', 'spam', 'other']);
      if (typeof data.id !== 'string' || !goalPattern.test(data.id) || !reasons.has(data.reason)) throw new HttpError(400, '신고 내용을 확인해 주세요.');
      const post = await posts.doc(postId(peer.id, user, data.id)).get();
      await db.collection('reports').add({reporter: user, owner: peer.id, goalId: data.id, reason: data.reason,
        title: post.exists ? post.get('title') : null, hasPhoto: post.exists ? post.get('hasPhoto') === true : false,
        createdAt: new Date().toISOString(), status: 'open'});
      console.error('MATE_REPORT', JSON.stringify({owner: peer.id, goalId: data.id, reason: data.reason}));
      return;
    }
    if (route === 'cheer') {
      const peer = await findMate(user, data.code);
      if (typeof data.id !== 'string' || !goalPattern.test(data.id) || (data.cheer !== null && !cheerOptions.has(data.cheer))) {
        throw new HttpError(400, '응원을 확인해 주세요.');
      }
      const ref = posts.doc(postId(peer.id, user, data.id));
      await db.runTransaction(async tx => {
        if ((await tx.get(ref)).exists) tx.update(ref, {cheer: data.cheer});
      });
      return;
    }
    throw new HttpError(404, '요청한 기능을 찾을 수 없어요.');
  }

  async function deleteAccount(user) {
    const profile = await profiles.doc(user).get();
    const [owned, incoming, linked] = await Promise.all([
      posts.where('owner', '==', user).get(),
      posts.where('receiver', '==', user).get(),
      links.where('members', 'array-contains', user).get()
    ]);
    const refs = [...owned.docs, ...incoming.docs, ...linked.docs].map(doc => doc.ref);
    if (profile.exists) refs.push(codes.doc(profile.get('code')), profile.ref);
    for (let index = 0; index < refs.length; index += 400) {
      const batch = db.batch();
      for (const ref of refs.slice(index, index + 400)) batch.delete(ref);
      await batch.commit();
    }
    await bucket.deleteFiles({prefix: 'goal-photos/' + encodeURIComponent(user) + '/'});
  }

  return {state, board, photo, update, deleteAccount};
}
