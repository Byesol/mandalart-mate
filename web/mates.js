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

  const tones = ['#fcf5dd', '#e1fb78', '#ffdb78', '#bce4fd', '#ffd0bd', '#d8c9fb', '#b6ecd8', '#f6c9e2'];

  function mateRail(accepted) {
    const chips = accepted.map((friend, index) => {
      const initial = Array.from(friend.name.trim())[0] || 'M';
      return '<button class="home-avatar-button" type="button" data-mates-action="filter" data-mate-code="' + friend.code +
        '" aria-pressed="' + (filter === friend.code) + '"><span class="home-avatar" style="--avatar-tone:' + tones[index % tones.length] + '">' +
        app.escape(initial) + '</span><span class="home-avatar-name">' + app.escape(friend.name) + '</span></button>';
    }).join('');
    return '<nav class="board-rail" aria-label="메이트"><div class="home-avatars">' +
      '<button class="home-avatar-button" type="button" data-mates-action="filter" data-mate-code="" aria-pressed="' + !filter +
      '"><span class="home-avatar home-self">' + app.icon('people') + '</span><span class="home-avatar-name">소식</span></button>' + chips +
      '<button class="home-avatar-button" type="button" data-mates-action="invite"><span class="home-avatar home-add">' + app.icon('plus') +
      '</span><span class="home-avatar-name">메이트 추가</span></button></div></nav>';
  }

  function cheersStrip() {
    const recent = (data.received ?? []).filter(item => item.cheerAt).slice(0, 3);
    if (!recent.length) return '';
    return '<section class="mate-thanks"><h2>받은 응원</h2>' + recent.map(item => '<div class="mate-thanks-row">' + reactions[item.cheer] +
      ' <span><strong>' + app.escape(item.name) + '</strong>님이 ‘' + app.escape(item.title) + '’에 응원을 보냈어요</span><small>' + ago(item.cheerAt) +
      '</small></div>').join('') + '</section>';
  }

  function render() {
    if (auth && !account) return renderLogin(auth.state());
    if (auth) queueMicrotask(hydratePhotos);
    if (!data) {
      const prompt = error ? '<div class="panel"><p class="empty-note">' + app.escape(error) + '</p>' +
        button('retry', '다시 불러오기') + '</div>' : '<p class="panel empty-note" aria-live="polite">메이트를 불러오는 중이에요.</p>';
      return '<section class="mates-page"><div class="mate-heading"><h1>메이트</h1></div>' + prompt + '</section>';
    }
    const accepted = data.connections.filter(friend => friend.status === 'accepted');
    const current = accepted.find(friend => friend.code === filter);
    if (filter && !current) filter = '';
    const rail = mateRail(accepted);
    if (current) {
      const posts = data.posts.filter(post => post.code === current.code);
      queueMicrotask(() => app.fillMateBoard(current.code));
      return '<section class="mates-page">' + rail +
        '<div class="mate-heading"><h1>' + app.escape(current.name) + '님의 만다라트</h1></div>' +
        '<div id="mate-board-slot" data-code="' + current.code + '"></div>' +
        '<div class="mate-actions">' + button('sharing', app.icon('share') + '내 목표 공개 설정', current.code) +
        button('block-ask', '차단', current.code) + '</div>' +
        '<div class="mate-feed-heading"><h2>' + app.escape(current.name) + '님의 소식</h2></div>' +
        (posts.length ? '<div class="mate-feed">' + posts.map(feedCard).join('') + '</div>' :
          '<div class="panel"><p class="empty-note">아직 공개한 목표가 없어요.</p></div>') + '</section>';
    }
    const outgoing = data.connections.filter(friend => friend.status === 'pending' && friend.outgoing);
    const incoming = data.connections.filter(friend => friend.status === 'pending' && !friend.outgoing);
    const waiting = outgoing.map(friend => '<div class="mate-request">' + avatar(friend.name) + '<strong>' +
      app.escape(friend.name) + '</strong><span class="mate-muted">응답 대기</span></div>').join('');
    const requests = incoming.map(friend => '<div class="mate-request">' + avatar(friend.name) + '<strong>' + app.escape(friend.name) +
      '</strong>' + button('accept', '수락', friend.code) + button('decline', '거절', friend.code) + '</div>').join('');
    return '<section class="mates-page">' + rail +
      '<div class="mate-heading"><h1>메이트</h1>' + button('invite', app.icon('plus') + '메이트 추가') + '</div>' +
      '<div class="mate-profile">' + avatar(data.profile.name) +
      '<div><strong>' + app.escape(data.profile.name) + '</strong><small>내 코드 ' + data.profile.code + ' · 메이트 ' + accepted.length + '명</small></div>' +
      '<button type="button" class="icon-button" data-mates-action="name" aria-label="내 닉네임 편집">' + app.icon('edit') + '</button></div>' +
      (requests || waiting ? '<section class="mate-requests"><h2>연결 요청</h2>' + requests + waiting + '</section>' : '') +
      cheersStrip() +
      '<div class="mate-feed-heading"><h2>메이트 소식</h2>' + (accepted.length ? button('sharing', '목표 공개') : '') + '</div>' +
      (data.posts.length ? '<div class="mate-feed">' + data.posts.map(feedCard).join('') + '</div>' :
        '<div class="panel"><p class="empty-note">' + (accepted.length ? '메이트가 공개한 목표가 여기에 보여요.' :
          '메이트를 추가하면 서로의 목표판을 보고 응원할 수 있어요.') + '</p>' +
          (accepted.length ? '' : '<p class="demo-hint">먼저 체험해 보려면 메이트 추가에서 데모 메이트 코드 <strong>DE30DE30DE30DE</strong>를 입력해 보세요.</p>') + '</div>') +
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
    const goals = window.Mandalart.populatedGoals(app.board());
    const goalList = goals.map(entry => '<label class="check-line share-option"><input type="checkbox" name="goal" value="' +
      entry.id + '"' + (choices.has(entry.id) ? ' checked' : '') + '><span>' + app.escape(title(entry.goal)) +
      '</span><small>' + app.escape(app.label(entry)) + '</small></label>').join('');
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
      const posts = goals.filter(entry => on.has(entry.id));
      const allowPhoto = form.elements.photos.checked;
      submit(form, async () => {
        if (allowPhoto) {
          for (const entry of posts) {
            if (entry.goal.photo) await request('photo', {id: entry.id, data: entry.goal.photo});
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

  function snapshot(entry, allowPhoto, board = app.board()) {
    const tint = entry.groupIndex === null ? 4 : window.Mandalart.groups[entry.groupIndex];
    const area = entry.kind === 'action' ? (board.goals[entry.groupIndex].main.text || '실행 목표') :
      entry.kind === 'core' ? '중심 목표' : '영역 목표';
    return {id: entry.id, title: title(entry.goal), area, tint, doneAt: entry.goal.doneAt, hasPhoto: allowPhoto && !!entry.goal.photo};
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
            const board = app.board();
            const entry = window.Mandalart.locate(board, id);
            if (window.Mandalart.filled(entry.goal)) {
              const allowPhoto = sharing.get(id);
              if (allowPhoto && entry.goal.photo) await request('photo', {id, data: entry.goal.photo}, owner);
              await request('goal', {goal: snapshot(entry, allowPhoto, board)}, owner);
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
    const before = new Map(window.Mandalart.populatedGoals(previous).map(entry => [entry.id, entry]));
    const after = new Map(window.Mandalart.populatedGoals(next).map(entry => [entry.id, entry]));
    for (const id of new Set([...before.keys(), ...after.keys()])) {
      const old = before.get(id);
      const current = after.get(id);
      if (!old || !current || old.goal.photo !== current.goal.photo ||
          JSON.stringify(snapshot(old, true, previous)) !== JSON.stringify(snapshot(current, true, next))) pending.add(id);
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

  window.Mates = {configure, changed, render, renderAlerts, unreadCount, markSeen, select, open, homeMembers, refreshHome, boardFor,
    signedIn: () => !!(auth && account)};
})();
