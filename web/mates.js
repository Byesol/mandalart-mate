(function () {
  'use strict';

  const native = window.MandalartNative;
  const auth = native?.auth;
  let account = auth?.state().user ?? null;
  const protectedImages = new Map();
  let photosObserver;
  let app;
  let data;
  let error = '';
  let filter = '';
  let loading;
  let syncing = false;
  let pending = new Set();
  const syncKey = 'mandalart-mate-pending-social';
  const reactions = {heart: '💛', clap: '👏', fire: '🔥'};
  const reactionLabels = {heart: '마음', clap: '박수', fire: '응원'};
  const date = new Intl.DateTimeFormat('ko-KR', {month: 'long', day: 'numeric'});
  function active() {
    return Boolean(document.querySelector('.mates-page'));
  }

  function repaint() {
    if (active()) app.refresh();
  }

  async function fetchApi(route, init, owner = account) {
    return auth ? auth.fetchMates('api/mates/' + route, init, owner) : fetch('./api/mates/' + route, init);
  }

  const canConnect = () => !auth || !!account;
  const queueKey = owner => auth ? syncKey + '-' + owner : syncKey;

  function readPending(owner = account) {
    try { return new Set(JSON.parse(localStorage.getItem(queueKey(owner)) ?? '[]')); }
    catch { return new Set(); }
  }

  async function request(route, payload, owner = account) {
    if (auth && owner !== account) throw new Error('로그인 계정이 변경되었어요.');
    const init = payload === undefined ? undefined : {
      method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)
    };
    const response = await fetchApi(route, init, owner);
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const failure = new Error(result.error ?? '메이트 서버에 연결하지 못했어요.');
      failure.status = response.status;
      throw failure;
    }
    return result;
  }

  async function load(refresh = true) {
    if (loading) return loading;
    const owner = account;
    const operation = request('state').then(state => {
      if (account !== owner) throw new Error('로그인 계정이 변경되었어요.');
      data = state;
      error = '';
      if (filter && !state.connections.some(friend => friend.code === filter && friend.status === 'accepted')) filter = '';
      return state;
    }).catch(reason => {
      if (account === owner) error = reason.message;
      throw reason;
    }).finally(() => {
      if (loading === operation) loading = undefined;
      if (refresh && account === owner) repaint();
      if (account === owner) app.badge?.();
    });
    loading = operation;
    return operation;
  }

  function homeMembers() {
    const friends = data?.connections.filter(item => item.status === 'accepted') ?? [];
    return friends;
  }

  function refreshHome() {
    return canConnect() ? load(false).catch(() => {}) : Promise.resolve();
  }

  async function boardFor(code) {
    const owner = account;
    const board = await request('board?code=' + encodeURIComponent(code));
    const posts = [];
    for (let index = 0; index < board.posts.length; index += 6) {
      const batch = board.posts.slice(index, index + 6);
      posts.push(...await Promise.all(batch.map(async post => ({
        ...post,
        photo: post.hasPhoto ? await imageUrl(code, post).catch(() => null) : null
      }))));
    }
    if (owner !== account) throw new Error('로그인 계정이 변경되었어요.');
    return {...board, code, posts};
  }

  function photoRoute(code, post) {
    return 'photo?code=' + encodeURIComponent(code) + '&id=' + encodeURIComponent(post.id) +
      '&v=' + encodeURIComponent(post.updatedAt);
  }

  async function imageUrl(code, post) {
    const route = photoRoute(code, post);
    if (!auth) return './api/mates/' + route;
    if (protectedImages.has(route)) return protectedImages.get(route);
    const owner = account;
    const task = (async () => {
      const response = await fetchApi(route);
      if (!response.ok || response.headers.get('Content-Type')?.split(';')[0] !== 'image/jpeg') {
        throw new Error('사진을 불러오지 못했어요.');
      }
      const blob = await response.blob();
      if (owner !== account) throw new Error('로그인 계정이 변경되었어요.');
      return URL.createObjectURL(blob);
    })();
    protectedImages.set(route, task);
    task.catch(() => {
      if (protectedImages.get(route) === task) protectedImages.delete(route);
    });
    return task;
  }

  function hydratePhotos() {
    if (!auth || !data) return;
    photosObserver?.disconnect();
    photosObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const img = entry.target;
        photosObserver.unobserve(img);
        const post = data?.posts.find(item => item.code + ':' + item.id === img.dataset.protectedMatePhoto);
        if (post) imageUrl(post.code, post).then(url => {
          if (img.isConnected) img.src = url;
        }).catch(() => { img.hidden = true; });
      }
    }, {rootMargin: '180px'});
    document.querySelectorAll('img[data-protected-mate-photo]').forEach(img => photosObserver.observe(img));
  }

  function avatar(name, index = 4) {
    return '<span class="mate-avatar" style="--friend-color:' + window.Mandalart.palettes[index][0] + '" aria-hidden="true">' +
      app.escape(Array.from(name.trim())[0] || 'M') + '</span>';
  }

  function button(action, label, code = '', extra = '') {
    return '<button type="button" class="button secondary" data-mates-action="' + action + '" data-mate-code="' +
      app.escape(code) + '"' + extra + '>' + label + '</button>';
  }

  function feedCard(post) {
    const color = window.Mandalart.palettes[post.tint][0];
    const source = auth ? 'data-protected-mate-photo="' + app.escape(post.code + ':' + post.id) + '"' :
      'src="' + app.escape('./api/mates/' + photoRoute(post.code, post)) + '"';
    const picture = post.hasPhoto ? '<img class="mate-photo" ' + source + ' alt="' + app.escape(post.title) + ' 사진" loading="lazy">' : '';
    const reactionButtons = Object.entries(reactions).map(([reaction, symbol]) =>
      '<button type="button" class="mate-reaction" data-mates-action="cheer" data-mate-code="' + post.code +
      '" data-goal-id="' + post.id + '" data-reaction="' + reaction + '" aria-pressed="' + (post.cheer === reaction) +
      '" aria-label="' + reactionLabels[reaction] + '">' + symbol + '</button>').join('');
    return '<article class="mate-post"><div class="mate-post-head">' + avatar(post.name, post.tint) +
      '<div><strong>' + app.escape(post.name) + '</strong><p>' + date.format(new Date(post.doneAt || post.updatedAt)) + '</p></div>' +
      '<span class="mate-status" style="--friend-color:' + color + '">' + (post.doneAt ? app.icon('check') + '완료' : '진행 중') +
      '</span></div><h2>' + app.escape(post.title) + '</h2><p class="mate-post-area">' + app.escape(post.area) + '</p>' +
      picture + '<div class="mate-reactions" role="group" aria-label="응원 보내기">' + reactionButtons +
      (auth ? '<button type="button" class="mate-report" data-mates-action="report" data-mate-code="' + post.code +
        '" data-goal-id="' + post.id + '">신고</button>' : '') + '</div></article>';
  }

  const LIKE = 'heart';
  const mateBoardChoice = new Map();
  const keyOf = id => (id.includes('/') ? id.slice(0, id.indexOf('/')) : '');
  const localId = id => (id.includes('/') ? id.slice(id.indexOf('/') + 1) : id);

  // A mate's shared posts grouped into boards (original board first).
  function mateBoards(code) {
    const groups = new Map();
    for (const post of matePosts(code)) {
      const key = keyOf(post.id);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(post);
    }
    return [...groups].sort(([a], [b]) => (a === '' ? -1 : b === '' ? 1 : 0)).map(([key, posts]) => {
      const core = posts.find(post => localId(post.id) === 'core');
      return {key, posts, title: core?.title || posts.find(post => post.board)?.board || '목표판'};
    });
  }
  const actionId = /^(?:[a-z0-9]{8}\/)?[0-7]:[0-7]$/;
  const matePosts = code => data.posts.filter(post => post.code === code);
  const recency = post => post.doneAt || post.updatedAt || '';

  function boardFromPosts(posts) {
    const M = window.Mandalart;
    const board = M.createBoard();
    for (const post of posts) {
      const entry = M.locate(board, localId(post.id));
      if (entry) Object.assign(entry.goal, {text: post.title, doneAt: post.doneAt || null, photo: null});
    }
    return board;
  }

  // A tiny 9×9 preview of a mate's board: colored squares for shared goals, darker ones when done.
  function miniBoard(posts) {
    const M = window.Mandalart;
    const board = boardFromPosts(posts);
    let blocks = '';
    for (let block = 0; block < 9; block++) {
      let cells = '';
      for (let position = 0; position < 9; position++) {
        const goal = M.boardCell(board, block, position).goal;
        const color = M.palettes[block === 4 && position !== 4 ? position : block][0];
        cells += M.filled(goal) ? '<i style="--c:' + color + '"' + (goal.doneAt ? ' class="d"' : '') + '></i>' : '<i></i>';
      }
      blocks += '<span>' + cells + '</span>';
    }
    return '<span class="mini-board" aria-hidden="true">' + blocks + '</span>';
  }

  function stats(posts) {
    const actions = posts.filter(post => actionId.test(post.id));
    return {total: actions.length, done: actions.filter(post => post.doneAt).length};
  }

  function mateCard(friend) {
    const list = mateBoards(friend.code);
    const first = list[0];
    const count = stats(matePosts(friend.code));
    return '<button type="button" class="mate-card" data-mates-action="open-board" data-mate-code="' + friend.code + '">' +
      '<span class="mini-wrap">' + miniBoard(first?.posts ?? []) + (list.length > 1 ? '<span class="mini-count">목표판 ' + list.length + '개</span>' : '') + '</span>' +
      '<span class="mate-card-copy"><strong>' + app.escape(friend.name) + '</strong><small>' + app.escape(first?.title || '공개한 목표판 없음') +
      '</small><em>' + (count.total ? '완료 ' + count.done + ' / ' + count.total : '공개한 목표 없음') + '</em></span></button>';
  }

  function photoAttr(post) {
    return auth ? 'data-protected-mate-photo="' + app.escape(post.code + ':' + post.id) + '"' :
      'src="' + app.escape('./api/mates/' + photoRoute(post.code, post)) + '"';
  }

  function likeButton(post, wide = false) {
    const liked = Boolean(post.cheer);
    return '<button type="button" class="like' + (wide ? ' like-wide button' : '') + '" data-mates-action="like" data-mate-code="' + post.code +
      '" data-goal-id="' + post.id + '" aria-pressed="' + liked + '" aria-label="' + (liked ? '좋아요 취소' : '좋아요') + '">' +
      app.icon('heart') + (wide ? '<span>' + (liked ? '좋아요 취소' : '좋아요') + '</span>' : '') + '</button>';
  }

  // One compact line per update: avatar · goal · status · like.
  function feedRow(post, showName = true) {
    const multi = new Set(matePosts(post.code).map(item => keyOf(item.id))).size > 1;
    const meta = [showName ? post.name : '', post.doneAt ? '완료' : '진행 중', multi && post.board ? post.board : post.area, date.format(new Date(recency(post)))].filter(Boolean);
    return '<li class="feed-row' + (post.doneAt ? ' done' : '') + '"><button type="button" class="feed-main" data-mates-action="goal" data-mate-code="' + post.code +
      '" data-goal-id="' + post.id + '">' + avatar(post.name, post.tint) + '<span class="feed-copy"><strong>' + app.escape(post.title) +
      '</strong><small>' + app.escape(meta.join(' · ')) + '</small></span>' +
      (post.hasPhoto ? '<img class="feed-thumb" ' + photoAttr(post) + ' alt="" loading="lazy">' : '') + '</button>' + likeButton(post) + '</li>';
  }

  function openGoal(code, id) {
    const post = data?.posts.find(item => item.code === code && item.id === id);
    if (!post) return;
    const when = post.doneAt ? '완료 · ' + date.format(new Date(post.doneAt)) : '진행 중';
    app.dialog(post.title, [post.name, post.area, when].filter(Boolean).join(' · '),
      (post.hasPhoto ? '<div class="proof"><img ' + photoAttr(post) + ' alt="' + app.escape(post.title) + ' 사진"></div>' : '') +
      '<div class="goal-sheet-actions">' + likeButton(post, true) +
      (auth ? '<button type="button" class="text-link" data-mates-action="report" data-mate-code="' + post.code + '" data-goal-id="' + post.id + '">신고</button>' : '') + '</div>');
    hydratePhotos();
  }

  async function toggleLike(control) {
    const post = data?.posts.find(item => item.code === control.dataset.mateCode && item.id === control.dataset.goalId);
    if (!post || control.dataset.busy) return;
    const previous = post.cheer;
    post.cheer = previous ? null : LIKE;
    const paint = () => document.querySelectorAll('[data-mates-action="like"][data-mate-code="' + post.code + '"][data-goal-id="' + post.id + '"]').forEach(button => {
      const wide = button.classList.contains('like-wide');
      button.setAttribute('aria-pressed', String(Boolean(post.cheer)));
      button.setAttribute('aria-label', post.cheer ? '좋아요 취소' : '좋아요');
      if (wide) button.querySelector('span').textContent = post.cheer ? '좋아요 취소' : '좋아요';
    });
    paint();
    if (post.cheer) native?.haptic?.('light');
    control.dataset.busy = '1';
    try {
      await request('cheer', {code: post.code, id: post.id, cheer: post.cheer});
    } catch (reason) {
      post.cheer = previous;
      paint();
      app.toast(reason.message);
    } finally {
      delete control.dataset.busy;
    }
  }

  function cheersStrip() {
    const recent = (data.received ?? []).filter(item => item.cheerAt).slice(0, 3);
    if (!recent.length) return '';
    return '<section class="mate-thanks"><h2>받은 좋아요</h2>' + recent.map(item => '<div class="mate-thanks-row"><span class="like-dot">' + app.icon('heart') +
      '</span><span><strong>' + app.escape(item.name) + '</strong>님이 ‘' + app.escape(item.title) + '’을 좋아해요</span><small>' + ago(item.cheerAt) +
      '</small></div>').join('') + '</section>';
  }

  function renderMate(current) {
    const list = mateBoards(current.code);
    const chosen = list.find(item => item.key === mateBoardChoice.get(current.code)) ?? list[0];
    const posts = chosen?.posts ?? [];
    const count = stats(posts);
    const pills = list.length > 1 ? '<nav class="board-pills" aria-label="' + app.escape(current.name) + '님의 목표판">' + list.map(item =>
      '<button type="button" class="board-pill" data-mates-action="mate-board" data-mate-code="' + current.code + '" data-board-key="' + item.key +
      '" aria-pressed="' + (item === chosen) + '">' + app.escape(item.title) + '</button>').join('') + '</nav>' : '';
    const recent = posts.filter(post => actionId.test(post.id)).sort((a, b) => recency(b).localeCompare(recency(a))).slice(0, 8);
    queueMicrotask(hydratePhotos);
    return '<section class="mates-page">' +
      '<button type="button" class="button secondary back-area" data-mates-action="back">' + app.icon('people') + '메이트</button>' +
      '<div class="mate-heading"><div><h1>' + app.escape(current.name) + '님의 만다라트</h1><p class="mate-sub">' +
      (list.length > 1 ? '목표판 ' + list.length + '개 · ' : '') +
      (count.total ? '실행 목표 ' + count.total + '개 중 ' + count.done + '개 완료' : '아직 공개한 실행 목표가 없어요') + '</p></div></div>' +
      pills + (posts.length ? '<div class="mate-board-wrap" data-board-owner="' + current.code + '" data-board-key="' + (chosen?.key ?? '') + '">' + app.grid(boardFromPosts(posts)) + '</div>' +
        '<p class="board-hint">칸을 누르면 자세히 보고 좋아요를 누를 수 있어요.</p>' :
        '<div class="panel"><p class="empty-note">아직 나에게 공개한 목표가 없어요.</p></div>') +
      '<div class="mate-actions">' + button('sharing', app.icon('share') + '내 목표 공개 설정', current.code) + button('block-ask', '차단', current.code) + '</div>' +
      (recent.length ? '<div class="mate-feed-heading"><h2>최근 소식</h2></div><ul class="feed-list">' + recent.map(post => feedRow(post, false)).join('') + '</ul>' : '') +
      '</section>';
  }

  function render() {
    if (auth && !account) return renderLogin(auth.state());
    if (!data) {
      const prompt = error ? '<div class="panel"><p class="empty-note">' + app.escape(error) + '</p>' +
        button('retry', '다시 불러오기') + '</div>' : '<p class="panel empty-note" aria-live="polite">메이트를 불러오는 중이에요.</p>';
      return '<section class="mates-page"><div class="mate-heading"><h1>메이트</h1></div>' + prompt + '</section>';
    }
    const accepted = data.connections.filter(friend => friend.status === 'accepted');
    const current = accepted.find(friend => friend.code === filter);
    if (filter && !current) filter = '';
    if (current) return renderMate(current);
    queueMicrotask(hydratePhotos);
    const outgoing = data.connections.filter(friend => friend.status === 'pending' && friend.outgoing);
    const incoming = data.connections.filter(friend => friend.status === 'pending' && !friend.outgoing);
    const requests = incoming.map(friend => '<div class="mate-request">' + avatar(friend.name) + '<strong>' + app.escape(friend.name) +
      '<small>메이트 요청</small></strong>' + button('accept', '수락', friend.code) + button('decline', '거절', friend.code) + '</div>').join('') +
      outgoing.map(friend => '<div class="mate-request">' + avatar(friend.name) + '<strong>' + app.escape(friend.name) +
      '<small>응답을 기다리는 중</small></strong></div>').join('');
    const feed = data.posts.filter(post => actionId.test(post.id)).sort((a, b) => recency(b).localeCompare(recency(a))).slice(0, 20);
    return '<section class="mates-page">' +
      '<div class="mate-heading"><h1>메이트</h1>' + button('invite', app.icon('plus') + '추가') + '</div>' +
      (requests ? '<section class="mate-requests">' + requests + '</section>' : '') +
      (accepted.length ? '<div class="mate-cards">' + accepted.map(mateCard).join('') + '</div>' :
        '<div class="panel mate-empty"><p class="empty-note">메이트를 추가하면 서로의 목표판을 보고 좋아요로 응원할 수 있어요.</p>' +
        '<p class="demo-hint">먼저 체험해 보려면 <button type="button" class="text-link inline" data-mates-action="invite">메이트 추가</button>에서 데모 메이트 코드 <strong>DE30DE30DE30DE</strong>를 입력해 보세요.</p></div>') +
      '<div class="mate-me"><span>내 이름 <strong>' + app.escape(data.profile.name) + '</strong> · 내 코드 <strong>' + data.profile.code + '</strong></span>' +
      '<button type="button" class="text-link" data-mates-action="name">이름 수정</button></div>' +
      cheersStrip() +
      (feed.length ? '<div class="mate-feed-heading"><h2>최근 소식</h2>' + (accepted.length ? button('sharing', '내 목표 공개') : '') + '</div>' +
        '<ul class="feed-list">' + feed.map(post => feedRow(post)).join('') + '</ul>' : '') +
      '</section>';
  }

  // ---- Alerts: requests, cheers, completions and new connections, newest first ----
  const seenKey = () => 'mandalart-mate-alerts-seen-' + (account ?? 'local');
  function lastSeen() {
    try { return localStorage.getItem(seenKey()) ?? ''; } catch { return ''; }
  }

  function alerts() {
    if (!data) return [];
    const list = [];
    const month = Date.now() - 45 * 86_400_000;
    for (const friend of data.connections) {
      if (friend.status === 'pending' && !friend.outgoing) {
        list.push({kind: 'request', at: friend.createdAt ?? '', code: friend.code, name: friend.name, pending: true});
      } else if (friend.status === 'accepted' && friend.acceptedAt) {
        list.push({kind: 'accepted', at: friend.acceptedAt, code: friend.code, name: friend.name});
      }
    }
    for (const item of data.received ?? []) {
      if (item.cheerAt) list.push({kind: 'cheer', at: item.cheerAt, code: item.code, name: item.name, title: item.title, cheer: item.cheer});
    }
    const since = new Map(data.connections.map(friend => [friend.code, friend.acceptedAt ?? '']));
    for (const post of data.posts) {
      // Only completions that happened after becoming mates, so a new connection doesn't flood the list.
      if (post.doneAt && Date.parse(post.doneAt) > month && post.doneAt > (since.get(post.code) ?? '')) {
        list.push({kind: 'done', at: post.doneAt, code: post.code, name: post.name, title: post.title, tint: post.tint});
      }
    }
    return list.sort((a, b) => (b.pending ? 1 : 0) - (a.pending ? 1 : 0) || b.at.localeCompare(a.at)).slice(0, 60);
  }

  function unreadCount() {
    const seen = lastSeen();
    return alerts().filter(item => item.pending || (item.kind === 'cheer' && item.at > seen)).length;
  }

  function markSeen() {
    if (!data) return;
    try { localStorage.setItem(seenKey(), new Date().toISOString()); } catch {}
    setTimeout(() => app.badge?.(), 1200);
  }

  function ago(iso) {
    const time = Date.parse(iso);
    if (!Number.isFinite(time)) return '';
    const minutes = Math.round((Date.now() - time) / 60_000);
    if (minutes < 1) return '방금';
    if (minutes < 60) return minutes + '분 전';
    if (minutes < 1440) return Math.round(minutes / 60) + '시간 전';
    if (minutes < 10080) return Math.round(minutes / 1440) + '일 전';
    return date.format(new Date(time));
  }

  function alertRow(item, seen) {
    const name = '<strong>' + app.escape(item.name) + '</strong>';
    const goal = item.title ? '<b>‘' + app.escape(item.title) + '’</b>' : '';
    const text = item.kind === 'request' ? name + '님이 메이트 요청을 보냈어요.' :
      item.kind === 'accepted' ? name + '님과 메이트가 됐어요. 서로의 목표판을 볼 수 있어요.' :
      item.kind === 'cheer' ? name + '님이 ' + goal + '에 ' + reactions[item.cheer] + ' 응원을 보냈어요.' :
      name + '님이 ' + goal + ' 목표를 완료했어요 🎉';
    const unread = item.pending || item.at > seen;
    const actions = item.kind === 'request' ? '<div class="alert-actions">' + button('accept', '수락', item.code) + button('decline', '거절', item.code) + '</div>' : '';
    const open = item.kind === 'request' ? '' : ' data-mates-action="open-board" data-mate-code="' + item.code + '"';
    return '<div class="alert-item' + (unread ? ' unread' : '') + '"><button type="button" class="alert-main"' + open + '>' + avatar(item.name, item.tint ?? 4) +
      '<span class="alert-copy"><span>' + text + '</span><small>' + ago(item.at) + '</small></span>' +
      (unread ? '<i class="alert-dot" aria-label="새 알림"></i>' : '') + '</button>' + actions + '</div>';
  }

  function renderAlerts() {
    const heading = '<div class="mate-heading"><h1>알림</h1></div>';
    if (auth && !account) {
      return '<section class="mates-page alerts-page">' + heading + '<div class="panel login-panel"><h2>로그인하면 알림을 받을 수 있어요</h2>' +
        '<p>메이트 요청, 받은 응원, 메이트의 목표 완료 소식이 여기에 모여요.</p><button type="button" class="button primary" data-view="mates">메이트 탭에서 로그인</button></div></section>';
    }
    if (!data) {
      return '<section class="mates-page alerts-page">' + heading + (error ? '<div class="panel"><p class="empty-note">' + app.escape(error) + '</p>' +
        button('retry', '다시 불러오기') + '</div>' : '<p class="panel empty-note" aria-live="polite">알림을 불러오는 중이에요.</p>') + '</section>';
    }
    const seen = renderAlerts.seen ?? lastSeen();
    renderAlerts.seen = seen;
    const items = alerts();
    return '<section class="mates-page alerts-page">' + heading + (items.length ? '<div class="alert-list">' + items.map(item => alertRow(item, seen)).join('') + '</div>' :
      '<div class="panel"><p class="empty-note">아직 알림이 없어요. 메이트와 연결하면 요청, 응원, 완료 소식이 여기에 모여요.</p></div>') + '</section>';
  }

  function renderLogin(state) {
    const disabled = !state.configured || !state.ready || state.pending ? ' disabled' : '';
    // Kakao stays hidden until its REST key is configured on the server.
    const providers = [['apple', 'Apple로 로그인'], ['google', 'Google로 계속하기']];
    const choices = providers.map(([provider, label]) =>
      '<button type="button" class="login-provider login-provider-' + provider +
      '" data-mates-action="login" data-provider="' + provider + '"' + disabled + '>' + label + '</button>'
    ).join('');
    const message = state.error || (!state.ready ? '로그인 상태를 확인하고 있어요.' : state.pending ?
      '로그인 화면이 열리고 있어요.' : !state.configured ? '로그인 서버 연결을 준비 중이에요.' : '');
    return '<section class="mates-page"><div class="page-heading"><h1>메이트</h1></div>' +
      '<div class="panel login-panel"><h2>로그인하고 메이트와 함께해요</h2>' +
      '<p>친구를 연결하고 서로 공개한 목표에 응원할 수 있어요. 로그인하면 목표판도 클라우드에 자동 저장돼요.</p>' +
      '<div class="login-providers">' + choices + '</div>' +
      '<p class="dialog-copy" aria-live="polite">' + app.escape(message) + '</p>' +
      '<p class="login-terms">로그인하면 <button type="button" data-action="open-terms">이용약관</button>과 ' +
      '<button type="button" data-action="open-privacy">개인정보처리방침</button>에 동의하게 돼요. ' +
      '부적절한 콘텐츠와 괴롭힘은 허용되지 않아요.</p>' +
      (!state.configured ? button('hosted', '기존 웹 메이트 열기') : '') + '</div></section>';
  }

  function inviteDialog(prefill = '') {
    const invite = new URL(location.pathname, location.origin);
    invite.searchParams.set('mate', data.profile.code);
    invite.hash = 'mates';
    app.dialog('메이트 추가', auth ? '친구에게 내 코드를 보내거나 받은 코드를 입력하세요.' : '친구에게 내 링크를 보내거나 받은 코드를 입력하세요.',
      '<div class="mate-code-box"><span><small>내 코드</small><strong>' + data.profile.code + '</strong></span>' +
      button('copy', auth ? '내 코드 복사' : '초대 링크 복사') + '</div><form id="mate-invite-form">' +
      '<label class="field">친구 코드<input name="code" maxlength="30" autocapitalize="characters" spellcheck="false" value="' +
      app.escape(prefill) + '" required></label><p class="form-error" id="mate-dialog-error" role="alert"></p>' +
      '<button type="submit" class="button primary mate-wide">연결 요청 보내기</button></form>' +
      '<p class="demo-hint">체험용 데모 메이트 코드: <strong>DE30DE30DE30DE</strong></p>');
    const form = document.getElementById('mate-invite-form');
    form.addEventListener('submit', event => {
      event.preventDefault();
      const code = form.elements.code.value.trim().replace(/^MT[- ]?/i, '').replaceAll(' ', '').toUpperCase();
      submit(form, async () => {
        await request('request', {code});
        const current = new URL(location.href);
        current.searchParams.delete('mate');
        history.replaceState(history.state, '', current);
        app.close();
        app.toast('메이트 요청을 보냈어요.');
        await load();
      });
    });
    form.parentElement.querySelector('[data-mates-action="copy"]').dataset.invite = auth ? data.profile.code : invite.href;
  }

  function nameDialog() {
    app.dialog('닉네임 편집', '', '<form id="mate-name-form"><label class="field">메이트에게 보이는 이름<input name="name" maxlength="20" required value="' +
      app.escape(data.profile.name) + '"></label><p class="form-error" id="mate-dialog-error" role="alert"></p>' +
      '<button type="submit" class="button primary mate-wide">저장</button></form>');
    const form = document.getElementById('mate-name-form');
    form.addEventListener('submit', event => {
      event.preventDefault();
      submit(form, async () => {
        await request('profile', {name: form.elements.name.value});
        app.close();
        await load();
      });
    });
  }

  async function submit(form, handler) {
    const control = form.querySelector('[type="submit"]');
    if (control.disabled) return;
    control.disabled = true;
    try {
      await handler();
    } catch (reason) {
      const message = document.getElementById('mate-dialog-error');
      if (message) message.textContent = reason.message;
      else app.toast(reason.message);
    } finally {
      control.disabled = false;
    }
  }

  function shareDialog(code = '') {
    const friends = data.connections.filter(friend => friend.status === 'accepted');
    if (!code && friends.length === 1) code = friends[0].code;
    if (!code) {
      app.dialog('공개할 메이트', '', '<div class="mate-picker">' + friends.map(friend =>
        button('sharing', avatar(friend.name) + app.escape(friend.name), friend.code)).join('') + '</div>');
      return;
    }
    const friend = friends.find(item => item.code === code);
    if (!friend) return;
    const choices = new Map(data.selected.filter(item => item.code === code).map(item => [item.id, item]));
    const goals = entriesOf(app.boards());
    const multiple = app.boards().length > 1;
    let goalList = '';
    app.boards().forEach(board => {
      const items = goals.filter(entry => entry.board === board);
      if (!items.length) return;
      if (multiple) goalList += '<p class="share-board">' + app.escape(boardTitle(board)) + '</p>';
      goalList += items.map(entry => '<label class="check-line share-option"><input type="checkbox" name="goal" value="' +
        entry.fullId + '"' + (choices.has(entry.fullId) ? ' checked' : '') + '><span>' + app.escape(title(entry.goal)) +
        '</span><small>' + app.escape(app.label(entry, board)) + '</small></label>').join('');
    });
    app.dialog(friend.name + '에게 공개', '체크한 목표가 이 메이트의 소식에 표시돼요.',
      '<form id="mate-share-form">' + (goalList ? '<div class="share-list">' + goalList + '</div>' :
        '<p class="dialog-copy">목표판에 목표를 만든 뒤 공개할 수 있어요.</p>') +
      '<label class="check-line"><input type="checkbox" name="photos"' + ([...choices.values()].some(item => item.allowPhoto) ? ' checked' : '') +
      '> 선택한 목표의 사진도 공개</label><p class="form-error" id="mate-dialog-error" role="alert"></p>' +
      '<div class="dialog-actions">' + button('unlink', '메이트 연결 해제', code) +
      '<button type="submit" class="button primary">공개 설정 저장</button></div></form>');
    const form = document.getElementById('mate-share-form');
    form.addEventListener('submit', event => {
      event.preventDefault();
      const on = new Set(new FormData(form).getAll('goal'));
      const posts = goals.filter(entry => on.has(entry.fullId));
      const allowPhoto = form.elements.photos.checked;
      submit(form, async () => {
        if (allowPhoto) {
          for (const entry of posts) {
            if (entry.goal.photo) await request('photo', {id: entry.fullId, data: entry.goal.photo});
          }
        }
        await request('sharing', {code, goals: posts.map(entry => ({...snapshot(entry, allowPhoto), allowPhoto}))});
        await load(false);
        app.close();
        repaint();
        app.toast('메이트 공개 설정을 저장했어요.');
      });
    });
  }

  function title(goal) { return goal.text || '사진 기록'; }

  const fullId = (board, id) => (board.key ? board.key + '/' : '') + id;
  function boardTitle(board) {
    const index = app.boards().indexOf(board);
    return app.boardName(board, index < 0 ? 0 : index);
  }
  function entriesOf(boards) {
    const list = [];
    for (const board of boards) {
      for (const entry of window.Mandalart.populatedGoals(board)) list.push({...entry, fullId: fullId(board, entry.id), board});
    }
    return list;
  }
  function findEntry(id) {
    const slash = id.indexOf('/');
    const key = slash < 0 ? '' : id.slice(0, slash);
    const board = app.boards().find(item => (item.key ?? '') === key);
    if (!board) return null;
    const entry = window.Mandalart.locate(board, slash < 0 ? id : id.slice(slash + 1));
    return entry ? {...entry, fullId: id, board} : null;
  }

  function snapshot(entry, allowPhoto, board = entry.board ?? app.board()) {
    const tint = entry.groupIndex === null ? 4 : window.Mandalart.groups[entry.groupIndex];
    const area = entry.kind === 'action' ? (board.goals[entry.groupIndex].main.text || '실행 목표') :
      entry.kind === 'core' ? '중심 목표' : '영역 목표';
    return {id: entry.fullId ?? entry.id, title: title(entry.goal), area, board: boardTitle(board), tint, doneAt: entry.goal.doneAt,
      hasPhoto: allowPhoto && !!entry.goal.photo};
  }

  function persistPending(owner = account, queue = pending) {
    try { localStorage.setItem(queueKey(owner), JSON.stringify([...queue])); } catch {}
  }

  async function flush() {
    if (!canConnect() || syncing || !pending.size) return;
    syncing = true;
    const owner = account;
    const queue = pending;
    try {
      const current = data ?? await load(false);
      const sharing = new Map(current.selected.map(item => [item.id, false]));
      for (const item of current.selected) if (item.allowPhoto) sharing.set(item.id, true);
      while (owner === account && queue.size) {
        const id = queue.values().next().value;
        queue.delete(id);
        try {
          if (sharing.has(id)) {
            const entry = findEntry(id);
            if (entry && window.Mandalart.filled(entry.goal)) {
              const allowPhoto = sharing.get(id);
              if (allowPhoto && entry.goal.photo) await request('photo', {id, data: entry.goal.photo}, owner);
              await request('goal', {goal: snapshot(entry, allowPhoto)}, owner);
            } else {
              await request('goal', {id}, owner);
            }
          }
        } catch (reason) {
          queue.add(id);
          throw reason;
        } finally {
          persistPending(owner, queue);
        }
      }
    } catch {
      // The same IDs are retried when the connection returns or the app next starts.
    } finally {
      syncing = false;
      if (owner !== account) void flush();
    }
  }

  function changed(previous, next) {
    if (!canConnect()) return;
    const before = new Map(entriesOf(previous).map(entry => [entry.fullId, entry]));
    const after = new Map(entriesOf(next).map(entry => [entry.fullId, entry]));
    for (const id of new Set([...before.keys(), ...after.keys()])) {
      const old = before.get(id);
      const current = after.get(id);
      if (!old || !current || old.goal.photo !== current.goal.photo ||
          JSON.stringify(snapshot(old, true)) !== JSON.stringify(snapshot(current, true))) pending.add(id);
    }
    persistPending();
    flush();
  }

  async function open() {
    if (!canConnect()) return;
    try {
      await load();
      const invite = new URL(location.href).searchParams.get('mate');
      if (active() && /^[A-F0-9]{14}$/.test(invite ?? '') && !document.querySelector('dialog[open]')) inviteDialog(invite);
      flush();
    } catch {}
  }

  async function onClick(event) {
    const control = event.target.closest('[data-mates-action]');
    if (!control || control.disabled) return;
    if (control.dataset.matesAction === 'retry') {
      open();
      return;
    }
    const action = control.dataset.matesAction;
    if (auth && action === 'login') {
      await auth.signIn(control.dataset.provider);
      return;
    }
    if (auth && action === 'logout') {
      control.disabled = true;
      try { await auth.signOut(); } catch (reason) { app.toast(reason.message); }
      finally { control.disabled = false; }
      return;
    }
    if (action === 'hosted' && native) {
      try { await native.openMates(); }
      catch { app.toast('웹 메이트 화면을 열지 못했어요.'); }
      return;
    }
    if (!data && action !== 'delete-account' && action !== 'delete-account-confirm') return;
    const code = control.dataset.mateCode;
    if (action === 'filter') {
      filter = code;
      history.replaceState(history.state, '', code ? '#mate-' + code : '#mates');
      repaint();
      window.scrollTo(0, 0);
      return;
    }
    if (action === 'board' && code) return app.openBoard(code);
    if (action === 'open-board' && code) {
      filter = code;
      return app.openBoard(code);
    }
    if (action === 'back') {
      if (history.state?.mandalartFrom === '#mates') return history.back();
      filter = '';
      history.replaceState(history.state, '', '#mates');
      repaint();
      return;
    }
    if (action === 'goal' && code) return openGoal(code, control.dataset.goalId);
    if (action === 'mate-board' && code) {
      mateBoardChoice.set(code, control.dataset.boardKey);
      repaint();
      return;
    }
    if (action === 'like' && code) return toggleLike(control);
    if (action === 'invite') return inviteDialog();
    if (action === 'sharing') return shareDialog(code);
    if (action === 'name') return nameDialog();
    if (action === 'copy') {
      try {
        await navigator.clipboard.writeText(control.dataset.invite);
        app.toast(auth ? '메이트 코드를 복사했어요.' : '메이트 초대 링크를 복사했어요.');
      } catch {
        const field = document.createElement('input');
        field.value = control.dataset.invite;
        field.readOnly = true;
        field.setAttribute('aria-label', '메이트 초대 링크');
        control.closest('.mate-code-box').after(field);
        field.focus();
        field.select();
      }
      return;
    }
    if (auth && action === 'delete-account') {
      app.dialog('계정 삭제', '계정을 삭제하면 클라우드에 저장된 목표판과 사진, 메이트 프로필, 메이트 연결, 공개한 목표, 받은 응원이 서버에서 모두 지워지고 되돌릴 수 없어요. 이 기기에 저장된 목표판은 그대로 남아요.',
        '<p class="form-error" id="mate-dialog-error" role="alert"></p><div class="dialog-actions">' +
        '<button type="button" class="button" data-action="close">취소</button>' +
        button('delete-account-confirm', '삭제', '', ' data-danger') + '</div>');
      return;
    }
    if (auth && action === 'delete-account-confirm') {
      control.disabled = true;
      const owner = account;
      try {
        const response = await fetchApi('account', {method: 'DELETE'}, owner);
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error ?? '계정을 삭제하지 못했어요. 다시 시도해 주세요.');
        try { localStorage.removeItem(queueKey(owner)); } catch {}
        app.close();
        try { await auth.signOut(); } catch {}
        app.toast('계정을 삭제했어요.');
      } catch (reason) {
        const target = document.getElementById('mate-dialog-error');
        if (target) target.textContent = reason.message;
        else app.toast(reason.message);
        control.disabled = false;
      }
      return;
    }
    if (auth && action === 'report') {
      const goal = control.dataset.goalId;
      app.dialog('콘텐츠 신고', '부적절한 목표나 사진을 알려 주세요. 신고한 내용은 바로 내 소식에서 숨겨지고, 운영자가 24시간 안에 확인해 삭제하거나 이용을 제한해요.',
        '<form id="mate-report-form"><label class="field">신고 이유<select name="reason">' +
        '<option value="abuse">욕설·괴롭힘</option><option value="sexual">음란·선정적 내용</option><option value="violence">폭력·위험한 내용</option>' +
        '<option value="spam">스팸·광고</option><option value="other">기타</option></select></label>' +
        '<label class="check-line block-line"><input type="checkbox" name="block"> 이 메이트 차단하기 (연결이 끊기고 다시 연결할 수 없어요)</label>' +
        '<p class="form-error" id="mate-dialog-error" role="alert"></p><div class="dialog-actions">' +
        '<button type="button" class="button" data-action="close">취소</button><button type="submit" class="button primary">신고하기</button></div></form>');
      const form = document.getElementById('mate-report-form');
      form.addEventListener('submit', event => {
        event.preventDefault();
        submit(form, async () => {
          const blocking = form.elements.block.checked;
          await request('report', {code, id: goal, reason: form.elements.reason.value, block: blocking});
          if (blocking && filter === code) filter = '';
          app.close();
          app.toast(blocking ? '신고하고 차단했어요. 확인 후 조치할게요.' : '신고를 접수했어요. 확인 후 조치할게요.');
          await load();
        });
      });
      return;
    }
    if (action === 'block-ask') {
      app.dialog('메이트 차단', '차단하면 연결이 끊기고 서로 공개한 목표와 사진이 사라져요. 상대는 다시 연결 요청을 보낼 수 없어요.',
        '<div class="dialog-actions"><button type="button" class="button" data-action="close">취소</button>' +
        button('block', '차단', code, ' data-danger') + '</div>');
      return;
    }
    if (action === 'unlink') {
      app.dialog('메이트 연결 해제', '연결을 끊으면 서로 공개한 목표와 사진이 소식에서 사라져요.',
        '<div class="dialog-actions">' + button('sharing', '취소', code) + button('remove', '연결 해제', code) + '</div>');
      return;
    }
    control.disabled = true;
    try {
      if (action === 'cheer') {
        const cheer = control.getAttribute('aria-pressed') === 'true' ? null : control.dataset.reaction;
        await request('cheer', {code, id: control.dataset.goalId, cheer});
        if (cheer) app.toast('응원을 보냈어요.');
      } else if (action === 'remove') {
        await request('remove', {code});
        app.close();
      } else if (action === 'block') {
        await request('block', {code});
        if (filter === code) filter = '';
        app.close();
        app.toast('메이트를 차단했어요.');
      } else if (action === 'accept' || action === 'decline') {
        await request('respond', {code, accept: action === 'accept'});
      }
      await load();
    } catch (reason) {
      app.toast(reason.message);
    } finally {
      control.disabled = false;
    }
  }

  function configure(callbacks) {
    app = callbacks;
    pending = readPending();
    auth?.subscribe(next => {
      if (next.user !== account) {
        account = next.user;
        data = undefined;
        error = '';
        filter = '';
        loading = undefined;
        pending = readPending();
        photosObserver?.disconnect();
        for (const photo of protectedImages.values()) photo.then(url => URL.revokeObjectURL(url)).catch(() => {});
        protectedImages.clear();
        app.accountChanged();
        if (active()) void open();
        else app.refreshHome();
      } else {
        repaint();
      }
    });
    document.addEventListener('click', onClick);
    window.addEventListener('online', flush);
    window.addEventListener('focus', () => { if (active()) open(); });
    flush();
  }

  function select(code) {
    filter = code;
  }

  window.Mates = {configure, changed, render, renderAlerts, unreadCount, markSeen, select, openGoal, open, homeMembers, refreshHome, boardFor,
    signedIn: () => !!(auth && account)};
})();
