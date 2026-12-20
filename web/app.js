(function () {
  'use strict';

  const model = window.Mandalart;
  const native = window.MandalartNative;
  const $ = id => document.getElementById(id);
  const dialog = $('dialog');
  const icons = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.6 2.6 5.4-5.4"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.5 6.6-4m-6.6 7 6.6 4"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.3"/><path d="m4 17 4.5-4 3 2.5 3.5-4 5 5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    x: '<path d="m6 6 12 12M6 18 18 6"/>',
    edit: '<path d="m14 6 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z"/>',
    list: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h.01M7 15h.01M10 9h7m-7 6h7"/>',
    pulse: '<path d="M3 12h4l3-6 4 12 3-6h4"/>',
    growth: '<path d="M5 19V6m0 13h14M8 15l4-4 3 1 4-5"/>',
    work: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3M3 12h18m-11 0v2h4v-2"/>',
    heart: '<path d="M20.4 8.5c0 4.3-8.4 9.8-8.4 9.8s-8.4-5.5-8.4-9.8a4.4 4.4 0 0 1 8.4-1.7 4.4 4.4 0 0 1 8.4 1.7Z"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18m-5 5h2"/>',
    people: '<circle cx="9" cy="8" r="3"/><path d="M3 19v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m1-14a3 3 0 0 1 0 6m2 2a4 4 0 0 1 3 4v2"/>',
    spark: '<path d="M12 3c0 5-2 7-7 7 5 0 7 2 7 7 0-5 2-7 7-7-5 0-7-2-7-7Zm-7 12v4m-2-2h4m12-2v4m-2-2h4"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.6 8.4-2.2 5-5 2.2 2.2-5 5-2.2Z"/>',
    download: '<path d="M12 4v11m-4-4 4 4 4-4M5 17v3h14v-3"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
    bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z"/>'
  };
  const navigation = [
    ['board', 'grid', '홈'],
    ['areas', 'list', '목표 영역'],
    ['mates', 'people', '메이트']
  ];

  let board = model.createBoard();
  let boards = [board];
  let activeBoard = 0;
  let view = 'board';
  let activeGroup = null;
  let matePreview = null;
  let toastTimer;
  let dbPromise;
  let loading = true;
  let prepared = null;
  let previewUrl = null;
  let savePending = false;
  const completedShort = new Intl.DateTimeFormat('ko-KR', {month: 'long', day: 'numeric'});
  const localKey = 'mandalart-mate-board-v1';
  const appVersion = '1.0.0';
  const siteUrl = 'https://mates-api-194408282768.asia-northeast3.run.app';
  const contactEmail = 'bsj5967@gmail.com';

  function icon(name) {
    return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + '</svg>';
  }

  function escape(value) {
    return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
  }

  function db() {
    if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(localKey, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('boards');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }).catch(() => null);
    return dbPromise;
  }

  async function readKey(key) {
    const database = await db();
    if (!database) {
      const data = localStorage.getItem(localKey + (key === 'current' ? '' : '-' + key));
      return data ? JSON.parse(data) : null;
    }
    return new Promise((resolve, reject) => {
      const request = database.transaction('boards').objectStore('boards').get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  // All boards live in one record. The first board is the one shared with mates.
  async function loadBoards() {
    const saved = await readKey('collection');
    if (saved?.version === 2 && Array.isArray(saved.boards) && saved.boards.length) return saved;
    const legacy = await readKey('current');
    return legacy?.version === 1 ? {version: 2, active: 0, boards: [legacy]} : null;
  }

  async function persistBoards(collection) {
    const database = await db();
    if (!database) {
      localStorage.setItem(localKey + '-collection', JSON.stringify(collection));
      return;
    }
    await new Promise((resolve, reject) => {
      const transaction = database.transaction('boards', 'readwrite');
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error);
      transaction.objectStore('boards').put(collection, 'collection');
    });
  }

  async function commit(nextBoards, nextActive) {
    await persistBoards({version: 2, active: nextActive, boards: nextBoards});
    const previousBoards = boards;
    boards = nextBoards;
    activeBoard = nextActive;
    board = boards[activeBoard];
    window.Mates.changed(previousBoards, boards);
    cloud.changed();
  }

  async function update(change) {
    const nextBoard = JSON.parse(JSON.stringify(board));
    change(nextBoard);
    const nextBoards = boards.slice();
    nextBoards[activeBoard] = nextBoard;
    await commit(nextBoards, activeBoard);
  }

  // ---- Cloud backup: signed-in users' boards are saved to the server and synced across devices ----
  const cloud = (() => {
    const auth = native?.auth;
    const metaKey = 'mandalart-mate-cloud-v1';
    const hashCache = new Map();
    let meta = readMeta();
    let timer = null;
    let running = null;
    let again = false;
    let applying = false;
    let failed = false;

    function readMeta() {
      try { return JSON.parse(localStorage.getItem(metaKey)) ?? {}; } catch { return {}; }
    }
    function saveMeta() {
      try { localStorage.setItem(metaKey, JSON.stringify(meta)); } catch {}
    }
    const user = () => auth?.state().user ?? null;

    async function call(route, init = {}) {
      const response = await auth.fetchMates('api/mates/' + route, init, user());
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(result.error ?? '클라우드에 연결하지 못했어요.');
        error.status = response.status;
        throw error;
      }
      return result;
    }
    const put = (route, body) => call(route, {method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});

    function goalsOf(collection) {
      const list = [];
      for (const item of collection.boards) {
        list.push(item.core);
        for (const group of item.goals) list.push(group.main, ...group.actions);
      }
      return list;
    }

    async function hash(dataUrl) {
      if (hashCache.has(dataUrl)) return hashCache.get(dataUrl);
      const binary = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      hashCache.set(dataUrl, hex);
      return hex;
    }

    async function toCloud() {
      const copy = JSON.parse(JSON.stringify({version: 2, active: activeBoard, boards}));
      const uploaded = new Set(meta.photos ?? []);
      for (const goal of goalsOf(copy)) {
        if (typeof goal.photo !== 'string' || !goal.photo.startsWith('data:image/jpeg;base64,')) {
          goal.photo = null;
          continue;
        }
        const key = await hash(goal.photo);
        if (!uploaded.has(key)) {
          await put('backupphoto', {hash: key, data: goal.photo});
          uploaded.add(key);
          meta.photos = [...uploaded].slice(-500);
          saveMeta();
        }
        goal.photo = 'cloud:' + key;
      }
      return copy;
    }

    function blobToDataUrl(blob) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
    }

    async function fromCloud(collection) {
      const local = new Map();
      for (const goal of goalsOf({boards})) {
        if (typeof goal.photo === 'string' && goal.photo.startsWith('data:image/jpeg;base64,')) local.set(await hash(goal.photo), goal.photo);
      }
      for (const goal of goalsOf(collection)) {
        const match = typeof goal.photo === 'string' && /^cloud:([a-f0-9]{64})$/.exec(goal.photo);
        if (!match) { goal.photo = null; continue; }
        let photo = local.get(match[1]);
        if (!photo) {
          try {
            const response = await auth.fetchMates('api/mates/backupphoto?hash=' + match[1], {}, user());
            if (response.ok) {
              photo = String(await blobToDataUrl(await response.blob())).replace(/^data:[^;,]*;/, 'data:image/jpeg;');
              local.set(match[1], photo);
              hashCache.set(photo, match[1]);
            }
          } catch {}
        }
        goal.photo = photo ?? null;
      }
      collection.boards.forEach((item, index) => {
        model.migrateSavedBoard(item);
        item.onboardingComplete = true;
        if (typeof item.key !== 'string') item.key = index === 0 ? '' : newBoardKey();
      });
      return collection;
    }

    async function applyRemote(remote) {
      const collection = await fromCloud(remote.collection);
      applying = true;
      try {
        const index = Math.min(Math.max(0, collection.active | 0), collection.boards.length - 1);
        await commit(collection.boards, index);
      } finally {
        applying = false;
      }
      meta.rev = remote.rev;
      meta.dirty = false;
      saveMeta();
      if (!savePending) render();
    }

    async function push(force, baseRev) {
      const seq = meta.seq ?? 0;
      const collection = await toCloud();
      try {
        const result = await put('backup', {collection, baseRev, force});
        meta.rev = result.rev;
        if ((meta.seq ?? 0) === seq) meta.dirty = false;
        saveMeta();
      } catch (error) {
        if (error.status !== 409) throw error;
        again = true;
      }
    }

    const isEmpty = () => boards.every(item => model.populatedGoals(item).length === 0);

    function askConflict() {
      return new Promise(resolve => {
        let answered = false;
        showDialog('목표판을 어떻게 할까요?', '이 계정의 클라우드에 이미 목표판이 저장되어 있어요.',
          '<p class="dialog-copy">이 기기의 목표판과 클라우드의 목표판 중 하나를 고르세요. 고르지 않은 쪽은 덮어써져요.</p>' +
          '<div class="settings-list">' + actionButton('cloud-use-remote', '클라우드 목표판 불러오기', 'primary') +
          actionButton('cloud-use-device', '이 기기 목표판으로 덮어쓰기') + '</div>');
        const pick = choice => () => { answered = true; dialog.close(); resolve(choice); };
        dialog.querySelector('[data-action="cloud-use-remote"]').addEventListener('click', pick('remote'));
        dialog.querySelector('[data-action="cloud-use-device"]').addEventListener('click', pick('device'));
        dialog.addEventListener('close', () => { if (!answered) resolve(null); }, {once: true});
      });
    }

    async function firstSync(uid) {
      const remote = await call('backup');
      const fresh = {uid, rev: 0, dirty: false, seq: 0, photos: []};
      if (!remote.exists) {
        meta = fresh;
        saveMeta();
        if (!isEmpty()) await push(true, 0);
        return;
      }
      if (isEmpty()) {
        meta = fresh;
        await applyRemote(remote);
        toast('클라우드에 저장된 목표판을 불러왔어요.');
        return;
      }
      const choice = await askConflict();
      if (!choice || user() !== uid) return;
      meta = fresh;
      saveMeta();
      if (choice === 'remote') {
        await applyRemote(remote);
        toast('클라우드 목표판을 불러왔어요.');
      } else {
        await push(true, remote.rev);
        toast('이 기기의 목표판을 클라우드에 저장했어요.');
      }
    }

    async function regularSync() {
      const remote = await call('backup');
      if (remote.exists && remote.rev !== meta.rev) {
        if (!meta.dirty || Date.parse(remote.updatedAt) > (meta.editedAt ?? 0)) {
          await applyRemote(remote);
          return;
        }
        return push(true, remote.rev);
      }
      if (meta.dirty || !remote.exists) await push(false, remote.rev);
    }

    function sync() {
      if (!auth || !user() || loading) return Promise.resolve();
      if (running) {
        again = true;
        return running;
      }
      const uid = user();
      running = (async () => {
        try {
          if (meta.uid !== uid) await firstSync(uid);
          else await regularSync();
          if (meta.uid === uid) {
            meta.syncedAt = new Date().toISOString();
            saveMeta();
          }
          failed = false;
        } catch {
          failed = true;
        }
      })().finally(() => {
        running = null;
        if (again) {
          again = false;
          schedule(800);
        }
      });
      return running;
    }

    function schedule(delay = 1500) {
      clearTimeout(timer);
      timer = setTimeout(() => void sync(), delay);
    }

    function changed() {
      if (applying) return;
      meta.dirty = true;
      meta.seq = (meta.seq ?? 0) + 1;
      meta.editedAt = Date.now();
      saveMeta();
      if (user() && meta.uid === user()) schedule();
    }

    function start() {
      if (!auth) return;
      auth.subscribe(state => { if (state.ready && state.user) void sync(); });
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void sync(); });
      window.addEventListener('online', () => void sync());
      void sync();
    }

    function describe() {
      if (!auth) return null;
      if (!user()) return {signedIn: false};
      const time = meta.uid === user() && meta.syncedAt ? new Intl.DateTimeFormat('ko-KR', {month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit'}).format(new Date(meta.syncedAt)) : '';
      return {signedIn: true, failed, pending: Boolean(running) || meta.dirty, time};
    }

    return {start, changed, sync, describe};
  })();

  // Stable key per board, used to tell mates which board a shared goal belongs to. The original board keeps ''.
  const newBoardKey = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => 'abcdefghijklmnopqrstuvwxyz0123456789'[byte % 36]).join('');

  function boardName(target, index) {
    return model.goalTitle(target.core) || '목표판 ' + (index + 1);
  }

  function toast(message) {
    $('toast').textContent = message;
    $('toast').classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 3200);
  }

  function groupLabel(index, source = board) {
    return source.goals[index].main.text || '영역 ' + (index + 1);
  }

  function entryLabel(entry, source = board) {
    if (entry.kind === 'core') return '중심 목표';
    if (entry.kind === 'goal') return '영역 목표';
    return groupLabel(entry.groupIndex, source);
  }

  const areaIcons = ['pulse', 'growth', 'work', 'heart', 'wallet', 'people', 'spark', 'compass'];
  const completedDate = new Intl.DateTimeFormat('ko-KR', {year: 'numeric', month: 'long', day: 'numeric'});

  function navMarkup() {
    const unread = window.Mates?.unreadCount?.() ?? 0;
    return navigation.map(([id, symbol, label]) => {
      const action = 'data-view="' + id + '"';
      const selected = id === view || (id === 'areas' && view === 'completed');
      const current = selected ? ' aria-current="page"' : '';
      const badge = id === 'mates' && unread ? '<span class="nav-badge" aria-label="새 소식 ' + unread + '개">' + (unread > 9 ? '9+' : unread) + '</span>' : '';
      return '<button type="button" class="nav-button" ' + action + current + '><span class="nav-icon">' + icon(symbol) + badge +
        '</span><span>' + label + '</span></button>';
    }).join('');
  }

  function updateNav() {
    const nav = navMarkup();
    $('desktop-nav').innerHTML = nav;
    $('mobile-nav').innerHTML = nav;
  }

  function areaStyle(index) {
    const colors = model.palettes[model.groups[index]];
    return ' style="--tile:' + colors[0] + ';--area:' + colors[3] + '"';
  }

  function areaIcon(index) {
    return '<span class="area-icon">' + icon(areaIcons[index]) + '</span>';
  }

  function areaProgress(group) {
    const total = group.actions.filter(model.filled).length;
    const done = group.actions.filter(goal => model.filled(goal) && goal.doneAt).length;
    const label = total ? done + ' / ' + total + '개 완료' : '실행 목표 없음';
    const meter = '<span class="area-meter" aria-hidden="true">' + group.actions.map((_, index) => {
      const state = index < done ? ' class="done"' : index < total ? ' class="pending"' : '';
      return '<i' + state + '></i>';
    }).join('') + '</span>';
    return {label, meter};
  }

  // Goal areas: one simple checklist page. Board pills on top, then each area with its action goals.
  function boardPills() {
    return '<nav class="board-pills" aria-label="내 목표판">' + boards.map((item, index) =>
      '<button type="button" class="board-pill" data-board-index="' + index + '" aria-pressed="' + (index === activeBoard) + '">' +
      escape(boardName(item, index)) + '</button>').join('') +
      '<button type="button" class="board-pill add" data-action="new-board" aria-label="새 목표판">' + icon('plus') + '</button></nav>';
  }

  function checkRow(goal, id) {
    const done = Boolean(goal.doneAt);
    const title = escape(model.goalTitle(goal));
    return '<li class="check-row' + (done ? ' done' : '') + '"><button type="button" class="check" data-complete="' + id + '" aria-pressed="' + done +
      '" aria-label="' + title + (done ? ' 완료 취소' : ' 완료') + '"><i>' + icon('check') + '</i></button>' +
      '<button type="button" class="check-text" data-cell="' + id + '"><span>' + title + '</span>' +
      (done ? '<small>' + completedShort.format(new Date(goal.doneAt)) + ' 완료</small>' : '') + '</button>' +
      (goal.photo ? '<button type="button" class="check-photo" data-edit="' + id + '" aria-label="' + title + ' 사진"><img src="' + escape(goal.photo) + '" alt="" loading="lazy"></button>' : '') + '</li>';
  }

  function renderAreas() {
    const stats = model.progress(board);
    const sections = [];
    const empty = [];
    board.goals.forEach((group, index) => {
      const actions = group.actions.map((goal, position) => [goal, index + ':' + position]).filter(([goal]) => model.filled(goal));
      if (!model.filled(group.main) && !actions.length) {
        empty.push('<button type="button" class="empty-area"' + areaStyle(index) + ' data-edit="' + index + ':main"><i class="area-dot"></i>' +
          icon('plus') + escape(groupLabel(index)) + '</button>');
        return;
      }
      const done = actions.filter(([goal]) => goal.doneAt).length;
      const slot = model.nextGroupSlot(board, index);
      const add = slot ? '<li><button type="button" class="add-row" data-edit="' + slot + '">' + icon('plus') +
        (slot.endsWith(':main') ? '영역 이름 정하기' : '실행 목표 추가') + '</button></li>' : '';
      sections.push('<section class="area-section" id="area-section-' + index + '"' + areaStyle(index) + '>' +
        '<button type="button" class="area-title" data-edit="' + index + ':main" data-hold="' + index + ':main"><i class="area-dot"></i><strong>' + escape(groupLabel(index)) +
        '</strong><small>' + (actions.length ? done + ' / ' + actions.length : '') + '</small></button>' +
        '<ul class="checklist">' + actions.map(([goal, id]) => checkRow(goal, id)).join('') + add + '</ul></section>');
    });
    const percent = stats.total ? Math.round(stats.done / stats.total * 100) : 0;
    return '<nav class="board-rail" aria-label="내 목표판">' + homeRail() + '</nav><section class="areas-page" aria-labelledby="areas-title">' +
      '<div class="list-head"><div><p class="list-eyebrow">목표 영역</p><h1 id="areas-title">' + escape(boardName(board, activeBoard)) + '</h1></div>' +
      '<button type="button" class="text-link" data-view="completed">완료 기록' + (stats.completed.length ? ' ' + stats.completed.length : '') + icon('chevron') + '</button></div>' +
      '<div class="list-progress"><progress max="100" value="' + percent + '" aria-label="실행 목표 진행률"></progress><small>' +
      (stats.total ? '실행 목표 ' + stats.total + '개 중 ' + stats.done + '개 완료 · 누르면 완료, 길게 누르면 수정' : '영역을 정하고 실행 목표를 추가해 보세요') + '</small></div>' +
      (model.filled(board.core) ? '' : '<button type="button" class="add-row core-row" data-edit="core">' + icon('target') + '중심 목표 정하기</button>') +
      sections.join('') +
      (empty.length ? '<section class="empty-areas"><h2>비어 있는 영역</h2><div class="empty-area-list">' + empty.join('') + '</div></section>' : '') +
      '</section>';
  }

  function renderMission(stats) {
    // The board's own name (its core goal) is the page title; tapping it edits the core goal.
    const named = model.filled(board.core);
    return '<section class="board-lead"><div><button class="board-title' + (named ? '' : ' unnamed') + '" type="button" data-edit="core">' +
      '<h1>' + escape(named ? model.goalTitle(board.core) : '중심 목표를 정해 주세요') + '</h1>' + icon(named ? 'edit' : 'plus') + '</button></div>' +
      '<div class="board-progress"><strong>' + stats.percent + '%</strong><progress max="100" value="' + stats.percent +
      '" aria-label="실행 목표 진행률"></progress><small>' + (stats.total ? '실행 목표 ' + stats.total + '개 중 ' + stats.done + '개 완료' :
      '실행 목표를 채워 보세요') + '</small></div></section>';
  }

  function renderGridBlock(block, source = board, readonly = false) {
    const colors = model.palettes[block];
    const cells = Array.from({length: 9}, (_, position) => {
      const entry = model.boardCell(source, block, position);
      const goal = entry.goal;
      const mirrored = block === 4 && position !== 4 ? model.palettes[position] : null;
      const accent = mirrored ? ' style="--block:' + mirrored[0] + ';--area:' + mirrored[3] + '"' : '';
      const cellType = entry.kind === 'action' ? '' : ' ' + entry.kind;
      const name = entry.kind === 'action' ? entryLabel(entry, source) + ' 실행 목표' : entryLabel(entry, source);
      const filled = model.filled(goal);
      const label = name + (filled ? ' · ' + model.goalTitle(goal) : ' 추가') + (goal.photo ? ' · 사진 첨부' : '') +
        (goal.doneAt ? ' · 완료' : '');
      const mark = goal.doneAt ? '<span class="cell-mark">' + icon('check') + '</span>' : '';
      const photo = goal.photo ? '<img class="cell-photo" src="' + escape(goal.photo) + '" alt="">' : '';
      const caption = goal.text ? '<span class="cell-text">' + escape(goal.text) + '</span>' : '';
      const className = 'cell' + cellType + (goal.doneAt ? ' done' : '') + (filled ? '' : ' empty') +
        (goal.photo ? ' photographed' : '');
      if (readonly && !filled) return '<div class="' + className + ' unshared" aria-hidden="true"></div>';
      const attribute = readonly ? 'data-mate-goal' : filled ? 'data-cell' : 'data-edit';
      const hint = !readonly && filled ? (goal.doneAt ? ' · 눌러서 완료 취소, 길게 눌러 수정' : ' · 눌러서 완료, 길게 눌러 수정') : '';
      return '<button type="button" class="' + className + '" ' + attribute + '="' + entry.id +
        '" aria-label="' + escape(label + hint) + '"' + accent + '>' + (filled ? photo + caption : icon('plus')) + mark + '</button>';
    }).join('');
    return '<div class="block" style="--block:' + colors[0] + ';--cell:' + colors[1] +
      ';--block-line:' + colors[2] + ';--area:' + colors[3] + '" role="group" aria-label="' +
      escape(block === 4 ? '중심 목표와 영역 목표' : groupLabel(model.groups.indexOf(block), source)) + '">' + cells + '</div>';
  }

  function renderGrid(source = board, readonly = false) {
    const blocks = Array.from({length: 9}, (_, block) => renderGridBlock(block, source, readonly)).join('');
    return '<section class="panel grid-panel" aria-label="9×9 만다라트 목표판">' +
      '<div class="board-scroll"><div class="board">' + blocks + '</div></div>' +
      '</section>';
  }

  function homeRail() {
    const chips = boards.map((item, index) => {
      const current = index === activeBoard;
      return '<button class="home-avatar-button" type="button" data-board-index="' + index + '" aria-pressed="' + current +
        '" aria-label="' + escape(boardName(item, index)) + (current ? ' (선택됨, 누르면 관리)' : '') + '"><span class="home-avatar home-self' +
        (current ? '' : ' home-other') + '">' + icon('grid') + '</span><span class="home-avatar-name">' + escape(boardName(item, index)) +
        '</span></button>';
    }).join('');
    return '<div class="home-avatars">' + chips + '<button class="home-avatar-button" type="button" data-action="new-board">' +
      '<span class="home-avatar home-add">' + icon('plus') + '</span><span class="home-avatar-name">새 목표판</span></button></div>';
  }

  function toMateBoard(preview) {
    const result = model.createBoard();
    for (const post of preview.posts) {
      const entry = model.locate(result, post.id);
      if (!entry) continue;
      Object.assign(entry.goal, {text: post.title, doneAt: post.doneAt || null, photo: post.photo || null});
    }
    return result;
  }

  function homePanel() {
    return renderMission(model.progress(board)) + renderGrid() +
      '<p class="board-hint">' + (model.populatedGoals(board).length ? '칸을 누르면 완료 체크, <b>길게 누르면 수정</b>할 수 있어요.' :
        '빈 칸을 눌러 가운데 중심 목표부터 채워 보세요.') + '</p>';
  }

  // Renders a mate's 9×9 board into the Mates tab (#mate-board-slot), cached briefly so switching tabs feels instant.
  let mateCache = null;
  async function fillMateBoard(code, force = false) {
    const paint = () => {
      const slot = $('mate-board-slot');
      if (!slot || slot.dataset.code !== code) return;
      if (mateCache?.code === code && mateCache.error) {
        slot.innerHTML = '<div class="panel"><p class="empty-note">' + escape(mateCache.error) + '</p>' +
          '<button type="button" class="button secondary" data-action="refresh-mate" data-code="' + escape(code) + '">다시 불러오기</button></div>';
        return;
      }
      const preview = mateCache?.code === code ? mateCache.preview : null;
      if (!preview) {
        slot.innerHTML = '<p class="panel empty-note" aria-live="polite">목표판을 불러오는 중이에요.</p>';
        return;
      }
      matePreview = preview;
      const done = preview.posts.filter(post => post.doneAt).length;
      const shared = toMateBoard(preview);
      const core = preview.posts.find(post => post.id === 'core');
      slot.innerHTML = '<div class="mate-board-summary"><span>' + icon('target') + escape(core?.title || '중심 목표 비공개') + '</span><small>공개 ' +
        preview.posts.length + '개 · 완료 ' + done + '개</small></div>' + renderGrid(shared, true) +
        (preview.posts.length ? '' : '<p class="board-hint">아직 나에게 공개한 목표가 없어요.</p>');
    };
    const fresh = mateCache?.code === code && !mateCache.error && Date.now() - mateCache.at < 20_000;
    paint();
    if (fresh && !force) return;
    try {
      const preview = await window.Mates.boardFor(code);
      mateCache = {code, preview, at: Date.now()};
    } catch (reason) {
      mateCache = {code, error: reason.message, at: Date.now()};
    }
    paint();
  }

  function openMateGoal(id) {
    const preview = matePreview;
    const post = preview?.posts.find(item => item.id === id);
    if (!post) return;
    const state = post.doneAt ? '완료' : '진행 중';
    const photo = post.photo ? '<div class="proof"><img src="' + escape(post.photo) + '" alt="' + escape(post.title) +
      ' 사진"></div>' : '';
    showDialog(post.title, [preview.name, post.area, state].filter(Boolean).join(' · '), photo);
  }

  function taskRow(goal, groupIndex, index) {
    const id = groupIndex + ':' + index;
    const done = Boolean(goal.doneAt);
    const label = escape(model.goalTitle(goal));
    const photo = goal.photo ? '<img src="' + escape(goal.photo) + '" alt="" loading="lazy">' : icon('image');
    const photoButton = '<button type="button" class="icon-button task-extra' + (goal.photo ? ' has-photo' : '') +
      '" data-photo="' + id + '" aria-label="' + label + (goal.photo ? ' 사진 보기' : ' 사진 추가') + '">' + photo + '</button>';
    return '<div class="task-row' + (done ? ' done' : '') + '"><button type="button" class="task-check" data-complete="' +
      id + '" aria-pressed="' + done + '" aria-label="' + label + ' 완료"><i>' + (done ? icon('check') : '') + '</i></button>' +
      '<button type="button" class="task-name" data-edit="' + id + '">' + label + '</button>' + photoButton + '</div>';
  }

  function recentRow(entry) {
    const photo = entry.goal.photo ? '<img src="' + escape(entry.goal.photo) + '" alt="완료 인증 사진" loading="lazy">' : '';
    const accent = entry.groupIndex === null ? model.palettes[4][3] : model.palettes[model.groups[entry.groupIndex]][3];
    return '<button type="button" class="recent-row" data-edit="' + entry.id + '"><span class="recent-check" style="--area:' +
      accent + '">' + icon('check') + '</span><span class="recent-copy"><strong>' + escape(model.goalTitle(entry.goal)) +
      '</strong><small>' + escape(entryLabel(entry)) + '</small></span>' + photo + '</button>';
  }

  function renderCompleted(entries) {
    const days = new Map();
    for (const entry of entries) {
      const key = completedDate.format(new Date(entry.goal.doneAt));
      if (!days.has(key)) days.set(key, []);
      days.get(key).push(entry);
    }
    const lists = Array.from(days, ([date, items]) =>
      '<section class="completed-day"><h2>' + escape(date) + '</h2><div class="completed-list">' +
      items.map(recentRow).join('') + '</div></section>').join('');
    return '<button type="button" class="button secondary back-area" data-view="areas">' + icon('list') + '목표 영역</button>' +
      '<div class="completed-header"><h1>완료 기록</h1><p>' + escape(boardName(board, activeBoard)) + ' · ' + entries.length + '개 완료</p></div>' +
      (lists || '<section class="panel"><p class="empty-note">아직 완료한 목표가 없어요.</p></section>');
  }

  function render() {
    const stats = model.progress(board);
    const nav = navMarkup();
    document.querySelector('[data-action="images"]').hidden = view === 'mates';
    $('desktop-nav').innerHTML = nav;
    $('mobile-nav').innerHTML = nav;
    if (view === 'mates') {
      $('main-view').innerHTML = window.Mates.render();
      return;
    }

    if (view === 'completed') {
      $('main-view').innerHTML = renderCompleted(stats.completed);
      return;
    }
    const main = $('main-view');
    if (view === 'board') {
      main.innerHTML = '<nav id="home-boards" aria-label="내 목표판">' + homeRail() +
        '</nav><div id="home-board">' + homePanel() + '</div>';
      return;
    }
    main.innerHTML = renderAreas();
  }

  function showDialog(title, subtitle, content) {
    $('dialog-body').innerHTML = '<div class="dialog-head"><div><h2 id="dialog-title">' + escape(title) +
      '</h2>' + (subtitle ? '<p>' + escape(subtitle) + '</p>' : '') + '</div>' +
      '<button type="button" class="icon-button" data-action="close" aria-label="닫기">' + icon('x') + '</button></div>' + content;
    if (!dialog.open) dialog.showModal();
  }

  function closeDialog() {
    if (!savePending) dialog.close();
  }

  function actionButton(action, label, variant = 'secondary') {
    return '<button type="button" class="button ' + variant + '" data-action="' + action + '">' + label + '</button>';
  }

  function dialogActions(buttons) { return '<div class="dialog-actions">' + buttons + '</div>'; }

  function openEditor(id, {focusPhoto = false, navigateTo = null} = {}) {
    const entry = model.locate(board, id);
    if (!entry) return;
    const goal = entry.goal;
    const type = entry.kind === 'core' ? '중심 목표' : entry.kind === 'goal' ? '영역 목표' : '실행 목표';
    showDialog(type + (model.filled(goal) ? ' 편집' : ' 추가'), entry.kind === 'action' ? entryLabel(entry) : '',
      '<form id="goal-form"><label class="field">목표 이름<input name="text" maxlength="48" placeholder="목표 또는 사진 제목" value="' +
      escape(goal.text) + '"></label>' +
      '<label class="check-line"><input name="done" type="checkbox"' + (goal.doneAt ? ' checked' : '') + '> 완료했어요</label>' +
      '<div class="proof" id="proof">' + (native
        ? '<button class="button secondary" type="button" id="native-photo">' + icon('image') + ' 카메라·앨범</button>'
        : '<label class="field">사진<input name="image" type="file" accept="image/*"></label>') +
      '<div id="proof-preview"></div>' + actionButton('remove-photo', '사진 제거') +
      '<p class="dialog-copy">사진을 넣으면 목표판 칸에 바로 보여요.</p></div>' +
      '<p class="form-error" id="form-error" role="alert"></p>' +
      dialogActions((model.filled(goal) ? actionButton('delete-goal', '목표 삭제', 'secondary danger') : '') +
        actionButton('close', '취소') + '<button type="submit" class="button primary">저장</button>') + '</form>');
    const form = $('goal-form');
    const nativePhoto = $('native-photo');
    const photoControl = nativePhoto ?? form.elements.image;
    (focusPhoto ? photoControl : form.elements.text).focus({preventScroll: true});
    const remove = form.querySelector('[data-action="remove-photo"]');
    let photo = goal.photo;
    let photoTask = null;

    function syncPhoto() {
      $('proof-preview').innerHTML = photo ? '<img src="' + escape(photo) + '" alt="인증 사진 미리보기">' : '';
      remove.hidden = !photo;
    }
    syncPhoto();
    remove.addEventListener('click', () => {
      photo = null;
      if (form.elements.image) form.elements.image.value = '';
      photoTask = null;
      syncPhoto();
    });
    function pickPhoto(file) {
      if (!file || !form.isConnected) return;
      $('form-error').textContent = '';
      const task = compressPhoto(file);
      photoTask = task;
      task.then(result => {
        if (photoTask === task && form.isConnected) {
          photo = result;
          syncPhoto();
        }
      }).catch(() => {
        if (photoTask === task && form.isConnected) {
          if (form.elements.image) form.elements.image.value = '';
          $('form-error').textContent = '사진을 열 수 없어요. JPG, PNG 또는 WebP 사진을 선택해 주세요.';
        }
      }).finally(() => {
        if (photoTask === task) photoTask = null;
      });
    }
    form.elements.image?.addEventListener('change', () => pickPhoto(form.elements.image.files[0]));
    nativePhoto?.addEventListener('click', async () => {
      nativePhoto.disabled = true;
      try {
        pickPhoto(await native.choosePhoto());
      } catch (error) {
        if (form.isConnected && !/cancel/i.test(error.message ?? '')) $('form-error').textContent = '사진을 가져오지 못했어요.';
      } finally {
        nativePhoto.disabled = false;
      }
    });
    form.querySelector('[data-action="delete-goal"]')?.addEventListener('click', () => {
      confirmChange('이 목표를 지울까요?', '목표의 완료 기록과 인증 사진도 함께 삭제돼요.', async () => {
        await update(next => Object.assign(model.locate(next, id).goal, model.emptyGoal()));
        if (view === 'completed' && !model.progress(board).completed.length) view = 'board';
      }, '목표를 지웠어요.', '삭제', () => openEditor(id));
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (savePending) return;
      const input = form.elements.text;
      const text = input.value.trim();
      const done = form.elements.done.checked;
      const submit = form.querySelector('[type="submit"]');
      submit.disabled = true;
      savePending = true;
      try {
        if (photoTask) await photoTask;
        if (!text && !photo) {
          $('form-error').textContent = '목표 이름을 입력하거나 사진을 넣어 주세요.';
          input.focus();
          submit.disabled = false;
          return;
        }
        await update(next => Object.assign(model.locate(next, id).goal, {
          text, doneAt: done ? goal.doneAt || new Date().toISOString() : null, photo
        }));
        dialog.close();
        if (navigateTo === null) render();
        else switchView('areas', navigateTo);
        document.querySelector('[data-edit="' + id + '"]')?.focus({preventScroll: true});
        toast(done && !goal.doneAt ? '목표를 완료했어요!' : '목표를 저장했어요.');
      } catch {
        $('form-error').textContent = '저장하지 못했어요. 저장 공간과 사진 형식을 확인해 주세요.';
        submit.disabled = false;
      } finally {
        savePending = false;
      }
    });
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  async function compressPhoto(file) {
    if (!file.type.startsWith('image/') && !/\.(jpg|jpeg|png|webp|gif|heic|heif|avif)$/i.test(file.name)) throw new Error('Image required');
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      const scale = Math.min(1, 1100 / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const photo = canvas.toDataURL('image/jpeg', .77);
      return photo.length <= 860_000 ? photo : canvas.toDataURL('image/jpeg', .59);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function confirmChange(title, copy, callback, message, label, cancel) {
    const cancelAction = cancel ? 'cancel-confirm' : 'close';
    showDialog(title, '', '<p class="dialog-copy">' + escape(copy) + '</p><p class="form-error" id="form-error" role="alert"></p>' +
      dialogActions(actionButton(cancelAction, '취소') + '<button type="button" id="confirm" class="button primary">' + label + '</button>'));
    if (cancel) dialog.querySelector('[data-action="cancel-confirm"]').addEventListener('click', cancel);
    $('confirm').addEventListener('click', async () => {
      if (savePending) return;
      savePending = true;
      $('confirm').disabled = true;
      try {
        await callback();
        dialog.close();
        render();
        toast(message);
      } catch {
        $('form-error').textContent = '변경사항을 저장하지 못했어요. 다시 시도해 주세요.';
        $('confirm').disabled = false;
      } finally {
        savePending = false;
      }
    });
  }

  function openShare(initialSelection = null, includePhotos = false) {
    clearPreview();
    const goals = model.populatedGoals(board);
    if (goals.length === 0) {
      showDialog('공유할 목표 고르기', '', '<p class="dialog-copy">목표판에 목표를 추가하면 친구에게 공유할 수 있어요.</p>' +
        dialogActions(actionButton('close', '닫기', 'primary')));
      return;
    }
    const sharingList = goals.map(entry =>
      '<label class="check-line share-option"><input type="checkbox" value="' + entry.id + '"' +
      (initialSelection?.has(entry.id) ? ' checked' : '') + '><span>' + escape(model.goalTitle(entry.goal)) + '</span><small>' +
      escape(entryLabel(entry)) + (entry.goal.doneAt ? ' · 완료' : '') + '</small></label>').join('');
    showDialog('공유할 목표 고르기', '선택한 목표만 공유 이미지에 담겨요.',
      '<div class="share-controls"><button type="button" class="text-button" id="select-all">전체 선택</button>' +
      '<button type="button" class="text-button" id="clear-all">선택 해제</button><span class="share-count" id="share-count" aria-live="polite"></span></div>' +
      '<div class="share-list" id="share-list">' + sharingList + '</div>' +
      '<label class="check-line"><input type="checkbox" id="include-photos"' + (includePhotos ? ' checked' : '') + '> 사진도 포함</label>' +
      '<p class="form-error" id="form-error" role="alert"></p>' +
      dialogActions(actionButton('close', '취소') + '<button type="button" id="prepare-share" class="button primary">공유 이미지 만들기</button>'));
    const list = $('share-list');
    const choices = Array.from(list.querySelectorAll('input'));
    const selected = () => new Set(choices.filter(choice => choice.checked).map(choice => choice.value));
    const prepare = $('prepare-share');
    function count() {
      const size = selected().size;
      $('share-count').textContent = size + '개 선택';
      prepare.disabled = size === 0;
    }
    list.addEventListener('change', count);
    $('select-all').onclick = () => { choices.forEach(choice => { choice.checked = true; }); count(); };
    $('clear-all').onclick = () => { choices.forEach(choice => { choice.checked = false; }); count(); };
    count();
    prepare.addEventListener('click', async () => {
      prepare.disabled = true;
      const selection = selected();
      const withPhotos = $('include-photos').checked;
      try {
        const entries = goals.filter(entry => selection.has(entry.id));
        const blob = await shareImage(entries, withPhotos);
        if (!dialog.open || !prepare.isConnected) return;
        prepared = {
          file: new File([blob], '만다라트-공유-목표.png', {type: 'image/png'}),
          text: entries.map(entry => (entry.goal.doneAt ? '✓ ' : '□ ') + model.goalTitle(entry.goal)).join('\n'),
          selection, withPhotos
        };
        previewUrl = URL.createObjectURL(blob);
        const canShare = canShareFile(prepared.file);
        showDialog('공유 이미지', '선택한 목표 ' + entries.length + '개',
          '<div class="proof"><img src="' + previewUrl + '" alt="선택한 목표의 공유 이미지"></div>' +
          (canShare ? '' : '<p class="dialog-copy">이미지를 저장해 메신저에서 친구에게 보낼 수 있어요.</p>') +
          '<p class="form-error" id="form-error" role="alert"></p>' +
          dialogActions(actionButton('share-back', '다시 고르기') + actionButton('copy', '텍스트 복사') +
            actionButton('save-share-image', '이미지 저장') + (canShare ? actionButton('send', '친구에게 보내기', 'primary') : '')));
      } catch {
        if (prepare.isConnected) {
          $('form-error').textContent = '공유 이미지를 만들지 못했어요. 다시 시도해 주세요.';
          prepare.disabled = false;
        }
      }
    });
  }

  function canvasFont(size, weight = 600) {
    return weight + ' ' + size + 'px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  }

  function rectangle(ctx, x, y, w, h, radius, color) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function writeLines(ctx, text, maxWidth, maxRows) {
    const rows = [];
    let row = '';
    for (const character of text) {
      if (row && ctx.measureText(row + character).width > maxWidth) {
        rows.push(row.trimEnd());
        row = character.trimStart();
      } else {
        row += character;
      }
    }
    if (row) rows.push(row.trimEnd());
    if (rows.length <= maxRows) return rows;
    const visible = rows.slice(0, maxRows);
    let last = visible[maxRows - 1];
    while (last.length && ctx.measureText(last + '…').width > maxWidth) last = last.slice(0, -1);
    visible[maxRows - 1] = last + '…';
    return visible;
  }

  function toPng(canvas) {
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG export failed')), 'image/png'));
  }

  async function boardImage() {
    const photos = new Map(await Promise.all(model.populatedGoals(board).filter(entry => entry.goal.photo)
      .map(async entry => [entry.id, await loadImage(entry.goal.photo)])));
    const canvas = document.createElement('canvas');
    canvas.width = 1260;
    canvas.height = 1360;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#111111';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = canvasFont(27, 750);
    ctx.fillStyle = '#d8ef96';
    ctx.fillText('만다라트 메이트', 60, 65);
    ctx.font = canvasFont(42, 850);
    ctx.fillStyle = '#f6f5f9';
    const headline = writeLines(ctx, board.core.text || '내 만다라트', 1140, 1)[0];
    ctx.fillText(headline, 60, 124);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let block = 0; block < 9; block++) {
      const colors = model.palettes[block];
      const x = 60 + (block % 3) * 384;
      const y = 160 + Math.floor(block / 3) * 384;
      rectangle(ctx, x, y, 372, 372, 13, colors[2]);
      for (let pos = 0; pos < 9; pos++) {
        const entry = model.boardCell(board, block, pos);
        const cx = x + 4 + (pos % 3) * 122;
        const cy = y + 4 + Math.floor(pos / 3) * 122;
        const isCore = entry.kind === 'core';
        const areaColors = block === 4 && pos !== 4 ? model.palettes[pos] : colors;
        const fill = isCore ? '#f6f4dd' : !model.filled(entry.goal) ? '#252528' : entry.kind === 'goal' ? areaColors[0] : colors[1];
        rectangle(ctx, cx, cy, 120, 120, 6, fill);
        const photo = photos.get(entry.id);
        if (photo) {
          const side = Math.min(photo.naturalWidth, photo.naturalHeight);
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(cx, cy, 120, 120, 6);
          ctx.clip();
          ctx.drawImage(photo, (photo.naturalWidth - side) / 2, (photo.naturalHeight - side) / 2, side, side, cx, cy, 120, 120);
          if (entry.goal.text) rectangle(ctx, cx, cy + 83, 120, 37, 0, fill);
          ctx.restore();
        }
        if (entry.goal.doneAt) {
          rectangle(ctx, cx + 92, cy + 5, 22, 22, 5, '#d7ed85');
          ctx.font = canvasFont(16, 750);
          ctx.fillStyle = '#25291b';
          ctx.fillText('✓', cx + 103, cy + 16);
        }
        ctx.font = canvasFont(18, isCore ? 800 : 650);
        ctx.fillStyle = '#191b13';
        const lines = writeLines(ctx, entry.goal.text, 104, photo ? 1 : 4);
        lines.forEach((line, i) => ctx.fillText(line, cx + 60, cy + (photo ? 101 : 60) + (i - (lines.length - 1) / 2) * 20));
      }
    }
    return toPng(canvas);
  }

  async function shareImage(entries, withPhotos) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 800;
    ctx.font = canvasFont(24, 720);
    const items = entries.map(entry => {
      const hasPhoto = withPhotos && Boolean(entry.goal.photo);
      const lines = writeLines(ctx, model.goalTitle(entry.goal), hasPhoto ? 490 : 610, 4);
      return {entry, hasPhoto, lines, height: Math.max(hasPhoto ? 112 : 82, 53 + lines.length * 30)};
    });
    canvas.height = 158 + items.reduce((sum, item) => sum + item.height + 8, 0) + 22;
    ctx.fillStyle = '#111111';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#d8ef96';
    ctx.font = canvasFont(22, 750);
    ctx.fillText('만다라트 메이트', 42, 52);
    ctx.font = canvasFont(38, 850);
    ctx.fillText('공유한 목표 · ' + entries.length + '개', 42, 106);
    let y = 138;
    for (const item of items) {
      rectangle(ctx, 40, y, 720, item.height, 12, '#202027');
      const done = item.entry.goal.doneAt;
      rectangle(ctx, 55, y + 18, 26, 26, 5, done ? '#d8ef96' : '#32313c');
      ctx.fillStyle = done ? '#232817' : '#d8ef96';
      ctx.font = canvasFont(17, 750);
      ctx.fillText(done ? '✓' : '○', 61, y + 37);
      ctx.fillStyle = '#f6f5f9';
      ctx.font = canvasFont(24, 720);
      item.lines.forEach((line, i) => ctx.fillText(line, 92, y + 36 + i * 30));
      ctx.fillStyle = '#aaa9b5';
      ctx.font = canvasFont(18);
      ctx.fillText(done ? '완료' : '진행 중', 92, y + 36 + item.lines.length * 30);
      if (item.hasPhoto) {
        const image = await loadImage(item.entry.goal.photo);
        const side = Math.min(image.naturalWidth, image.naturalHeight);
        ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 650, y + 15, 82, 82);
      }
      y += item.height + 8;
    }
    return toPng(canvas);
  }

  function canShareFile(file) {
    if (native) return true;
    try {
      return Boolean(navigator.share && navigator.canShare?.({files: [file]}));
    } catch {
      return false;
    }
  }

  async function download(blob, name) {
    if (native) return native.shareImage(blob, name);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function clearPreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    prepared = null;
  }

  function copyShareText() {
    const value = prepared?.text;
    if (!value) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value).then(() => toast('선택한 목표를 복사했어요.')).catch(() => manualCopy(value));
    } else {
      manualCopy(value);
    }
  }

  function manualCopy(value) {
    const error = $('form-error');
    if (!error) return;
    error.textContent = '아래 텍스트를 선택해 복사하세요.';
    let field = $('manual-copy');
    if (!field) {
      field = document.createElement('textarea');
      field.id = 'manual-copy';
      field.readOnly = true;
      field.rows = 3;
      field.setAttribute('aria-label', '공유할 목표 텍스트');
      const label = document.createElement('div');
      label.className = 'field';
      label.append(field);
      error.after(label);
    }
    field.value = value;
    field.focus();
    field.select();
  }

  function readScreen() {
    const fragment = location.hash;
    const area = /^#area-([1-8])$/.exec(fragment);
    const mate = /^#mate-([A-F0-9]{14})$/.exec(fragment);
    if (mate) window.Mates.select(mate[1]);
    else if (fragment === '#mates') window.Mates.select('');
    view = fragment === '#completed' ? 'completed' : fragment === '#mates' || mate ? 'mates' :
      fragment === '#areas' || area ? 'areas' : 'board';
    activeGroup = area ? Number(area[1]) - 1 : null;
  }

  function showScreen() {
    readScreen();
    render();
    window.scrollTo(0, 0);
    $('main').focus({preventScroll: true});
    if (view === 'mates') {
      window.Mates.open();
      window.Mates.markSeen();
    }
    if (activeGroup !== null) $('area-section-' + activeGroup)?.scrollIntoView({block: 'start'});
  }

  function goTo(fragment) {
    if ((location.hash || '#board') !== fragment) history.pushState({mandalartFrom: location.hash || '#board'}, '', fragment);
    showScreen();
  }

  function switchView(next, group = null) {
    goTo(group === null ? '#' + next : '#area-' + (group + 1));
  }

  function openAddPicker() {
    const options = board.goals.map((_, index) => {
      const id = model.nextGroupSlot(board, index);
      return '<button type="button" class="area-card add-option"' + (id ? ' data-add-to="' + id + '"' : ' disabled') +
        areaStyle(index) + '><span class="area-card-head">' + areaIcon(index) + '<span class="area-copy"><strong>' +
        escape(groupLabel(index)) + '</strong><small>' + (id ? (id.endsWith(':main') ? '영역 목표 추가' : '실행 목표 추가') : '모든 칸 사용 중') +
        '</small></span></span></button>';
    }).join('');
    showDialog('목표 추가', '목표를 넣을 영역을 고르세요.', '<div class="area-grid add-grid">' + options + '</div>');
  }

  function startAdd() {
    if (activeGroup !== null) {
      const id = model.nextGroupSlot(board, activeGroup);
      if (id) openEditor(id);
      else toast('이 영역의 실행 목표가 모두 채워졌어요.');
      return;
    }
    if (!model.filled(board.core)) {
      openEditor('core');
      return;
    }
    openAddPicker();
  }

  function openExternal(path) {
    const url = siteUrl + path;
    if (native?.openUrl) native.openUrl(url).catch(() => toast('페이지를 열지 못했어요.'));
    else window.open(url, '_blank', 'noopener');
  }

  function cloudSection() {
    const info = cloud.describe();
    if (!info) return '';
    if (!info.signedIn) {
      return '<p class="settings-group">클라우드 저장</p><p class="dialog-copy">로그인하면 목표판이 클라우드에 자동으로 저장돼서, 앱을 다시 설치하거나 다른 기기에서도 그대로 불러올 수 있어요.</p>' +
        '<button type="button" class="login-provider login-provider-apple" data-mates-action="login" data-provider="apple">Apple로 로그인</button>' +
        '<button type="button" class="login-provider login-provider-google" data-mates-action="login" data-provider="google">Google로 계속하기</button>';
    }
    const state = info.failed ? '저장하지 못했어요. 연결을 확인해 주세요.' : info.pending ? '저장하는 중…' :
      '저장됨' + (info.time ? ' · ' + info.time : '');
    return '<p class="settings-group">클라우드 저장</p><div class="cloud-status"><span>' + icon('checkCircle') + '켜짐</span><small>' +
      escape(state) + '</small></div>' + actionButton('cloud-sync', '지금 동기화');
  }

  function openSettings() {
    const signedIn = window.Mates.signedIn();
    const link = (action, symbol, label) => '<button type="button" class="button secondary" data-action="' + action + '">' +
      icon(symbol) + label + '</button>';
    showDialog('설정', '', '<div class="settings-list">' +
      '<p class="settings-group">도움말</p>' + link('contact', 'mail', '문의하기') + link('open-support', 'list', '도움말·지원') +
      '<p class="settings-group">약관 및 정책</p>' + link('open-terms', 'doc', '이용약관') + link('open-privacy', 'shield', '개인정보처리방침') +
      cloudSection() +
      '<p class="settings-group">계정</p>' + (signedIn
        ? '<button type="button" class="button secondary" data-mates-action="logout">로그아웃</button>' +
          '<button type="button" class="button secondary" data-mates-action="delete-account" data-danger>계정 삭제(탈퇴)</button>'
        : '<p class="dialog-copy">로그인하지 않아도 목표판은 이 기기에 저장돼요.</p>') +
      '</div><p class="settings-version">만다라트 메이트 ' + appVersion + ' · 문의 ' + contactEmail + '</p>');
  }

  async function selectBoard(index) {
    if (savePending || index === activeBoard || !boards[index]) return;
    savePending = true;
    try {
      await commit(boards, index);
      render();
      window.scrollTo(0, 0);
    } catch {
      toast('목표판을 바꾸지 못했어요.');
    } finally {
      savePending = false;
    }
  }

  async function addBoard() {
    if (savePending) return;
    savePending = true;
    try {
      const fresh = model.createBoard();
      fresh.key = newBoardKey();
      await commit(boards.concat([fresh]), boards.length);
    } catch {
      toast('새 목표판을 만들지 못했어요.');
      return;
    } finally {
      savePending = false;
    }
    render();
    window.scrollTo(0, 0);
    openEditor('core');
  }

  function openBoardMenu() {
    const name = boardName(board, activeBoard);
    const shared = '메이트 탭의 "내 목표 공개"에서 이 목표판의 목표도 골라 공개할 수 있어요.';
    showDialog(name, '목표판 ' + (activeBoard + 1) + ' / ' + boards.length,
      '<p class="dialog-copy">' + escape(shared) + '</p>' +
      dialogActions((boards.length > 1 ? actionButton('delete-board', '이 목표판 삭제', 'secondary danger') : '') +
        actionButton('edit-core', '중심 목표 편집', 'primary')));
    dialog.querySelector('[data-action="edit-core"]').addEventListener('click', () => openEditor('core'));
    dialog.querySelector('[data-action="delete-board"]')?.addEventListener('click', () => {
      const index = activeBoard;
      const note = ' 메이트에게 공개한 이 판의 목표도 사라져요.';
      confirmChange('"' + name + '" 목표판을 지울까요?', '이 판의 목표와 완료 기록, 사진이 모두 삭제되고 되돌릴 수 없어요.' + note, async () => {
        const nextBoards = boards.filter((_, position) => position !== index);
        await commit(nextBoards, Math.min(index, nextBoards.length - 1));
      }, '목표판을 지웠어요.', '삭제', () => openBoardMenu());
    });
  }

  // Long-press a filled cell to edit it. A short tap toggles completion (handled in the click listener).
  let press = null;
  let suppressClick = false;
  function cancelPress() {
    if (!press) return;
    clearTimeout(press.timer);
    press.cell.classList.remove('pressing');
    press = null;
  }
  document.addEventListener('pointerdown', event => {
    const cell = event.target.closest('[data-cell], [data-hold]');
    if (!cell || event.button > 0 || loading || savePending) return;
    cancelPress();
    cell.classList.add('pressing');
    press = {cell, x: event.clientX, y: event.clientY, timer: setTimeout(() => {
      const id = cell.dataset.cell || cell.dataset.hold;
      cancelPress();
      suppressClick = cell;
      setTimeout(() => { suppressClick = false; }, 800);
      native?.haptic?.('medium');
      openEditor(id);
    }, 480)};
  });
  document.addEventListener('pointermove', event => {
    if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) cancelPress();
  });
  for (const type of ['pointerup', 'pointercancel', 'scroll']) document.addEventListener(type, cancelPress, {passive: true, capture: type === 'scroll'});
  document.addEventListener('contextmenu', event => {
    const cell = event.target.closest('[data-cell], [data-hold]');
    if (!cell) return;
    event.preventDefault();
    if (!native && !press) openEditor(cell.dataset.cell || cell.dataset.hold);
  });

  async function toggleCompletion(id) {
    const entry = model.locate(board, id);
    if (!entry || !model.filled(entry.goal)) return;
    savePending = true;
    const done = !entry.goal.doneAt;
    const control = document.querySelector('[data-complete="' + id + '"]');
    if (control) control.disabled = true;
    try {
      await update(next => { model.locate(next, id).goal.doneAt = done ? new Date().toISOString() : null; });
      render();
      document.querySelector('[data-complete="' + id + '"], [data-cell="' + id + '"]')?.focus({preventScroll: true});
      native?.haptic?.(done ? 'success' : 'light');
      toast(done ? '완료했어요! 🎉' : '완료를 취소했어요.');
    } catch {
      if (control) control.disabled = false;
      toast('완료 상태를 저장하지 못했어요.');
    } finally {
      savePending = false;
    }
  }

  document.addEventListener('click', async event => {
    const control = event.target.closest('[data-action], [data-view], [data-edit], [data-cell], [data-open-area], [data-complete], [data-photo], [data-add-to], [data-board-index], [data-open-mate], [data-mate-goal]');
    if (control && suppressClick === control) {
      suppressClick = false;
      return;
    }
    if (!control || loading || savePending) return;
    if (control.dataset.cell) {
      await toggleCompletion(control.dataset.cell);
      return;
    }
    if (control.dataset.view) {
      event.preventDefault();
      switchView(control.dataset.view);
      return;
    }
    if (control.dataset.openMate) {
      goTo('#mate-' + control.dataset.openMate);
      return;
    }
    if (control.dataset.boardIndex !== undefined) {
      const index = Number(control.dataset.boardIndex);
      if (index === activeBoard) openBoardMenu();
      else await selectBoard(index);
      return;
    }
    if (control.dataset.mateGoal) {
      const wrap = control.closest('[data-board-owner]');
      const key = wrap?.dataset.boardKey;
      window.Mates.openGoal(wrap?.dataset.boardOwner, (key ? key + '/' : '') + control.dataset.mateGoal);
      return;
    }
    if (control.dataset.openArea !== undefined) {
      switchView('areas', Number(control.dataset.openArea));
      return;
    }
    if (control.dataset.edit) {
      openEditor(control.dataset.edit);
      return;
    }
    if (control.dataset.complete) {
      await toggleCompletion(control.dataset.complete);
      return;
    }
    if (control.dataset.photo) {
      openEditor(control.dataset.photo, {focusPhoto: true});
      return;
    }
    if (control.dataset.addTo) {
      const entry = model.locate(board, control.dataset.addTo);
      if (entry) openEditor(entry.id, {navigateTo: entry.groupIndex});
      return;
    }

    switch (control.dataset.action) {
      case 'new-board':
        await addBoard();
        break;
      case 'settings':
        openSettings();
        break;
      case 'cloud-sync':
        control.disabled = true;
        await cloud.sync();
        if (dialog.open) openSettings();
        toast(cloud.describe()?.failed ? '동기화하지 못했어요. 잠시 후 다시 시도해 주세요.' : '클라우드와 동기화했어요.');
        break;
      case 'contact':
        location.href = 'mailto:' + contactEmail + '?subject=' + encodeURIComponent('[만다라트 메이트] 문의');
        break;
      case 'open-support':
        openExternal('/support');
        break;
      case 'open-terms':
        openExternal('/terms');
        break;
      case 'open-privacy':
        openExternal('/privacy');
        break;
      case 'close':
        closeDialog();
        break;
      case 'new':
        startAdd();
        break;
      case 'areas':
        if (history.state?.mandalartFrom === '#areas') history.back();
        else switchView('areas');
        break;
      case 'refresh-mate':
        mateCache = null;
        if (control.dataset.code) fillMateBoard(control.dataset.code, true);
        break;
      case 'share':
        openShare();
        break;
      case 'share-back':
        if (prepared) openShare(prepared.selection, prepared.withPhotos);
        break;
      case 'send':
        if (prepared) {
          try {
            if (native) await native.shareImage(prepared.file, prepared.file.name);
            else await navigator.share({files: [prepared.file]});
          } catch (error) {
            if (error.name !== 'AbortError' && $('form-error')) $('form-error').textContent = '공유하지 못했어요. 이미지를 저장해 보낼 수 있어요.';
          }
        }
        break;
      case 'copy':
        copyShareText();
        break;
      case 'save-share-image':
        if (prepared) {
          try {
            await download(prepared.file, prepared.file.name);
          } catch (error) {
            if (!/cancel/i.test(error.message ?? '')) toast('이미지를 저장하지 못했어요.');
          }
        }
        break;
      case 'images':
        showDialog('이미지 저장', '', '<div class="image-actions">' +
          actionButton('export', '9×9 전체판 저장', 'primary') + actionButton('share', '고른 목표를 이미지로 저장') + '</div>');
        break;
      case 'export':
        try {
          const blob = await boardImage();
          await download(blob, '내-만다라트.png');
          closeDialog();
          if (!native) toast('목표판 이미지 다운로드를 시작했어요.');
        } catch {
          toast('이미지를 만들지 못했어요. 다시 시도해 주세요.');
        }
        break;
    }
  });

  dialog.addEventListener('cancel', event => {
    if (savePending) event.preventDefault();
  });
  dialog.addEventListener('close', clearPreview);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) closeDialog();
  });
  window.addEventListener('popstate', () => {
    if (dialog.open && !savePending) dialog.close();
    showScreen();
  });

  async function start() {
    const exportButton = document.querySelector('[data-action="images"]');
    exportButton.innerHTML = icon('download');
    document.querySelector('[data-action="settings"]').innerHTML = icon('settings');
    try {
      const saved = await loadBoards();
      if (saved) {
        let changed = false;
        saved.boards.forEach((item, index) => {
          if (typeof item.key !== 'string') { item.key = index === 0 ? '' : newBoardKey(); changed = true; }
        });
        for (const item of saved.boards) {
          if (model.migrateSavedBoard(item)) changed = true;
          if (!item.onboardingComplete) { item.onboardingComplete = true; changed = true; }
        }
        boards = saved.boards;
        activeBoard = Math.min(Math.max(0, saved.active | 0), boards.length - 1);
        board = boards[activeBoard];
        await persistBoards({version: 2, active: activeBoard, boards});
      }
    } catch {
      toast('저장한 목표를 불러오지 못했어요.');
    }
    const invite = new URL(location.href).searchParams.get('mate');
    if (/^[A-F0-9]{14}$/.test(invite ?? '') && location.hash !== '#mates') {
      history.replaceState(history.state, '', '#mates');
    }
    loading = false;
    window.Mates.configure({
      board: () => boards[0], boards: () => boards, boardName, label: entryLabel, icon, escape, dialog: showDialog, close: closeDialog, toast, refresh: render,
      refreshHome: () => {}, openExternal, badge: updateNav, fillMateBoard, grid: source => renderGrid(source, true),
      openBoard: code => goTo('#mate-' + code),
      accountChanged: () => {
        if (dialog.open && !savePending) closeDialog();
        mateCache = null;
        render();
      }
    });
    readScreen();
    render();
    if (view === 'mates') {
      window.Mates.open();
      window.Mates.markSeen();
    }
    window.Mates.refreshHome();
    cloud.start();
    native?.onBack(({canGoBack}) => {
      if (savePending) return;
      if (dialog.open) closeDialog();
      else if (canGoBack) history.back();
      else if (location.hash && location.hash !== '#board') switchView('board');
      else native.closeApp();
    });
    if (!native && 'serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  start();
})();
