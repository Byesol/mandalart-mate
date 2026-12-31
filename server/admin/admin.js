'use strict';
const $ = selector => document.querySelector(selector);
const day = 86400000;
const errors = {account: '이 계정으로는 열 수 없어요. 관리자 계정으로 다시 로그인해 주세요.', failed: '로그인을 끝내지 못했어요. 다시 시도해 주세요.'};

// Everything from the server is added as text, never as HTML.
function h(tag, props, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter(child => child !== null && child !== undefined && child !== false));
  return node;
}
function icon(path) {
  const node = document.createElement('span');
  node.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';
  return node.firstChild;
}

const number = value => value.toLocaleString('ko-KR');
const count = (value, unit) => number(value) + unit;
const date = time => new Date(time).toLocaleDateString('ko-KR', {year: 'numeric', month: 'long', day: 'numeric'});
function ago(time) {
  if (!time) return '없음';
  const minutes = Math.max(0, Math.floor((Date.now() - time) / 60000));
  if (minutes < 1) return '방금';
  if (minutes < 60) return minutes + '분 전';
  if (minutes < 1440) return Math.floor(minutes / 60) + '시간 전';
  if (minutes < 43200) return Math.floor(minutes / 1440) + '일 전';
  return date(time);
}

// A board as 9×9 cells. `shape` has the centre goal, then each area with its 8 actions: 0 empty, 1 written, 2 done.
const palette = ['#d4ef9b', '#ffe28c', '#bce0f7', '#f8c5b6', '#ecebc9', '#f8d3a6', '#b9ebd9', '#f3cce4', '#d9cef4'];
function board(shape, label) {
  const rects = [];
  for (let block = 0; block < 9; block++) {
    for (let place = 0; place < 9; place++) {
      const area = block < 4 ? block : block - 1;
      const other = place < 4 ? place : place - 1;
      const state = block === 4 ? (place === 4 ? shape[0] : shape[1 + other * 9]) : place === 4 ? shape[1 + area * 9] : shape[2 + area * 9 + other];
      const x = (block % 3) * 31 + (place % 3) * 10, y = Math.floor(block / 3) * 31 + Math.floor(place / 3) * 10;
      const fill = state === '2' ? '#14170c' : state === '1' ? palette[block === 4 ? place : block] : '#eceee6';
      rects.push('<rect x="' + x + '" y="' + y + '" width="9" height="9" rx="1.5" fill="' + fill + '"/>');
    }
  }
  const node = document.createElement('span');
  node.innerHTML = '<svg class="board" viewBox="0 0 91 91" role="img">' + rects.join('') + '</svg>';
  node.firstChild.setAttribute('aria-label', label);
  return node.firstChild;
}
const actionsOf = shape => [...shape.slice(1)].filter((_, index) => index % 9);
const written = shape => actionsOf(shape).filter(state => state !== '0').length;
const done = shape => actionsOf(shape).filter(state => state === '2').length;
const sum = (list, value) => list.reduce((total, item) => total + value(item), 0);
const shapeText = shape => (written(shape) ? '64칸 중 ' + written(shape) + '칸 적음, ' + done(shape) + '칸 완료' : '아직 비어 있음');
const fullest = person => [...person.boards].sort((a, b) => written(b) - written(a))[0];
const swatch = fill => icon('M4 4h16v16H4z').cloneNode(true).outerHTML.replace('<path', '<path fill="' + fill + '"');

let data = null;
let filter = 'all', search = '', shown = 40;

async function call(path, body) {
  const response = await fetch('/admin/api/' + path, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {});
  if (response.status === 401) { location.href = '/admin'; throw new Error('다시 로그인해 주세요.'); }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? '서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.');
  return result;
}
let toastTimer;
function toast(message) {
  // Shown again each time so that it lies above an open dialog
  $('#toast').hidePopover();
  $('#toast').showPopover();
  $('#toast').textContent = message;
  $('#toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 3500);
}
async function act(button, body, message) {
  button.disabled = true;
  try {
    await call('act', body);
    await load(true);
    toast(message);
    return true;
  } catch (error) {
    toast(error.message);
    button.disabled = false;
    return false;
  }
}

const groups = {
  all: ['전체', () => true],
  active: ['이번 주에 씀', person => person.savedAt > data.at - 7 * day],
  quiet: ['한 달 넘게 쉼', person => (person.savedAt ?? person.joinedAt ?? 0) < data.at - 30 * day],
  stopped: ['공유 멈춤', person => person.restricted]
};
const restricted = person => person.restricted && h('span', {class: 'tag'}, '공유 멈춤');

function chart() {
  const {days} = data;
  const top = Math.max(4, ...days.map(item => item.count));
  const tip = h('div', {class: 'tip', hidden: true});
  const label = item => new Date(item.date + 'T12:00:00+09:00').toLocaleDateString('ko-KR', {month: 'long', day: 'numeric', timeZone: 'Asia/Seoul'});
  const grid = h('div', {class: 'grid'}, h('span', {}, count(top, '명')));
  grid.style.top = '0';
  const bars = h('div', {class: 'bars'}, grid, days.map((item, index) => {
    const bar = h('i');
    bar.style.height = item.count / top * 100 + '%';
    const show = () => { tip.textContent = label(item) + ' ' + count(item.count, '명'); tip.style.left = Math.min(92, Math.max(8, (index + .5) / days.length * 100)) + '%'; tip.hidden = false; };
    const hide = () => { tip.hidden = true; };
    return h('button', {type: 'button', 'aria-label': label(item) + ' ' + count(item.count, '명'), onmouseenter: show, onfocus: show, onclick: show, onmouseleave: hide, onblur: hide}, bar);
  }));
  return h('div', {class: 'chart'}, bars, h('div', {class: 'axis'}, h('span', {}, label(days[0])), h('span', {}, label(days[15])), h('span', {}, '오늘')), tip);
}

function today() {
  const {people, reports, days} = data;
  const active = people.filter(groups.active[1]).length;
  const open = reports.filter(report => report.open);
  const month = sum(days, item => item.count), week = sum(days.slice(-7), item => item.count), before = sum(days.slice(-14, -7), item => item.count);
  const boards = people.flatMap(person => person.boards).filter(written);
  const steps = [['로그인했어요', people.length], ['목표를 적었어요', people.filter(person => person.boards.some(written)).length],
    ['한 칸 이상 완료했어요', people.filter(person => person.boards.some(done)).length], ['메이트와 연결했어요', people.filter(person => person.mates).length]];
  const late = open.some(report => report.createdAt < Date.now() - day);
  return [
    h('div', {class: 'summary'},
      h('h1', {}, people.length ? ['지금까지 ' + count(people.length, '명') + '이 로그인했고', h('br'), '이번 주에 ' + count(active, '명') + '이 만다라트를 고쳤어요'] : '아직 로그인한 사람이 없어요'),
      h('p', {}, '이번 주에 새로 온 사람은 ' + count(week, '명') + ', 지난주는 ' + count(before, '명') + '이에요.')),
    h('div', {class: 'todo' + (open.length ? ' now' : '')},
      h('div', {}, h('b', {}, open.length ? '확인할 신고가 ' + count(open.length, '건') + ' 있어요' : '확인할 신고가 없어요'),
        h('p', {class: open.length ? '' : 'soft'}, open.length ? (late ? '24시간이 지난 신고가 있어요. 먼저 확인해 주세요.' : '접수된 지 24시간 안에 확인하기로 약속했어요.') : '새 신고가 들어오면 여기에 나와요.')),
      open.length ? h('a', {class: 'button', href: '#reports'}, '신고 보기') : null),
    h('section', {}, h('div', {class: 'head'}, h('h2', {}, '새로 온 사람'), h('p', {class: 'soft'}, '최근 30일 동안 ' + count(month, '명'))), chart()),
    h('section', {}, h('div', {class: 'head'}, h('h2', {}, '어디까지 써 봤을까요?'), h('p', {class: 'soft'}, '막대가 갑자기 짧아지는 곳이 사람들이 멈추는 곳이에요')),
      h('ol', {class: 'steps'}, steps.map(([label, value]) => {
        const share = people.length ? value / people.length : 0;
        const bar = h('i');
        bar.style.width = share * 100 + '%';
        return h('li', {}, h('b', {}, label), h('span', {class: 'track'}, bar), h('span', {}, count(value, '명') + ' · ' + Math.round(share * 100) + '%'));
      }))),
    h('section', {}, h('h2', {}, '모두 합치면'), h('div', {class: 'totals'},
      [['쓰고 있는 만다라트', count(boards.length, '개')], ['적은 칸', count(sum(boards, written), '칸')], ['완료한 칸', count(sum(boards, done), '칸')],
        ['메이트 연결', count(sum(people, person => person.mates) / 2, '쌍')]].map(([label, value]) => h('div', {}, h('b', {}, value), h('span', {class: 'soft'}, label))))),
    h('div', {class: 'note soft'}, h('p', {}, '로그인하지 않고 쓰는 사람은 서버에 기록이 없어서 세지 않아요. 앱을 내려받은 수는 App Store Connect와 Play Console에서 볼 수 있어요.'),
      h('p', {}, ago(data.at) + ' 기준 ', h('button', {class: 'link', onclick: event => refresh(event.currentTarget)}, '새로 고침')))
  ];
}
async function refresh(button) {
  button.disabled = true;
  try { await load(true); toast('최신 상태로 바꿨어요.'); } catch (error) { toast(error.message); button.disabled = false; }
}

function personRow(person) {
  const best = fullest(person), full = best && written(best);
  return h('li', {}, h('button', {class: 'person', onclick: () => openPerson(person.id)},
    full ? board(best, shapeText(best)) : h('span', {class: 'blank'}, '빈 판'),
    h('span', {}, h('strong', {}, person.name), restricted(person), h('small', {}, providers[person.provider] ?? '')),
    h('span', {}, person.boards.length ? '만다라트 ' + count(person.boards.length, '개') : '만다라트 없음',
      h('small', {}, count(sum(person.boards, written), '칸') + ' 적고 ' + count(sum(person.boards, done), '칸') + ' 완료')),
    h('span', {}, ago(person.savedAt), h('small', {}, person.savedAt ? '마지막 저장' : '저장한 적')),
    icon('M9 5l7 7-7 7')));
}
const providers = {google: 'Google로 로그인', apple: 'Apple로 로그인', kakao: '카카오로 로그인'};

function people() {
  const results = h('div');
  function draw() {
    const word = search.trim().toLowerCase();
    const found = data.people.filter(person => groups[filter][1](person) && person.name.toLowerCase().includes(word));
    results.replaceChildren(...(found.length ? [h('ul', {class: 'list'}, found.slice(0, shown).map(personRow)),
      found.length > shown ? h('button', {class: 'button line more', onclick: () => { shown += 40; draw(); }}, count(found.length - shown, '명') + ' 더 보기') : ''] :
      [h('div', {class: 'empty'}, h('b', {}, word ? '‘' + search.trim() + '’을 찾지 못했어요' : '여기에 해당하는 사람이 없어요'), word ? '아이디를 다시 확인해 주세요.' : '다른 조건을 골라 보세요.')]));
  }
  const chips = h('div', {class: 'chips', role: 'group', 'aria-label': '골라 보기'}, Object.entries(groups).map(([key, [label, test]]) =>
    h('button', {'aria-pressed': String(filter === key), onclick: event => {
      filter = key; shown = 40;
      for (const chip of event.currentTarget.parentNode.children) chip.setAttribute('aria-pressed', String(chip === event.currentTarget));
      draw();
    }}, label + ' ' + number(data.people.filter(test).length))));
  const legend = h('div', {class: 'legend'});
  legend.innerHTML = ['#eceee6|빈 칸', '#d4ef9b|적은 칸', '#14170c|완료한 칸'].map(item => '<span>' + swatch(item.split('|')[0]) + item.split('|')[1] + '</span>').join('');
  draw();
  return [h('div', {class: 'title'}, h('h1', {}, '사람들'), h('p', {class: 'soft'}, '최근에 저장한 순서예요. 개인정보를 지키려고 판에 적은 글과 사진은 보여 주지 않아요.')),
    h('div', {class: 'tools'}, h('input', {type: 'search', placeholder: '아이디로 찾기', 'aria-label': '아이디로 찾기', value: search, oninput: event => { search = event.target.value; shown = 40; draw(); }}), chips),
    legend, results];
}

function openPerson(id) {
  const person = data.people.find(item => item.id === id);
  if (!person) return;
  const sheet = $('#sheet');
  const redraw = () => { if (data.people.some(item => item.id === id)) openPerson(id); else sheet.close(); };
  const typed = h('input', {'aria-label': '삭제할 사람의 아이디', placeholder: person.name, autocomplete: 'off', oninput: () => { remove.disabled = typed.value.trim() !== person.name; }});
  const remove = h('button', {class: 'button danger', disabled: true, onclick: async () => {
    if (await act(remove, {action: 'delete', id, name: person.name}, person.name + '님의 계정을 삭제했어요.')) redraw();
  }}, '완전히 삭제하기');
  const confirm = h('div', {hidden: true}, h('p', {}, '삭제하려면 ', h('b', {}, person.name), '을(를) 똑같이 입력하세요.'), typed, remove);
  const ask = h('button', {class: 'button line', onclick: () => { ask.hidden = true; confirm.hidden = false; typed.focus(); }}, '계정 삭제');
  const share = h('button', {class: 'button line', onclick: async () => {
    if (await act(share, {action: person.restricted ? 'allow' : 'restrict', id}, person.restricted ? '다시 공유할 수 있게 했어요.' : '공유를 멈췄어요.')) redraw();
  }}, person.restricted ? '다시 공유하게 하기' : '공유 멈추기');
  sheet.replaceChildren(h('div', {class: 'sheet'},
    h('div', {class: 'top'}, h('span', {class: 'soft'}, providers[person.provider] ?? ''), h('button', {'aria-label': '닫기', onclick: () => sheet.close()}, icon('M5 5l14 14M19 5L5 19'))),
    h('h2', {id: 'sheet-title'}, person.name, restricted(person)),
    h('dl', {class: 'facts'}, [['처음 로그인', person.joinedAt ? date(person.joinedAt) : '알 수 없음'], ['마지막 저장', ago(person.savedAt)], ['메이트', count(person.mates, '명')], ['받은 신고', count(person.reports, '건')]]
      .map(([term, value]) => h('div', {}, h('dt', {}, term), h('dd', {}, value)))),
    h('h3', {}, '만다라트 ' + count(person.boards.length, '개')),
    person.boards.length ? h('div', {class: 'boards'}, person.boards.map(shape => h('div', {}, board(shape, shapeText(shape)), h('p', {class: 'soft'}, shapeText(shape))))) : h('p', {class: 'soft'}, '아직 저장한 만다라트가 없어요.'),
    h('div', {class: 'manage'},
      h('h3', {}, person.restricted ? '공유가 멈춰 있어요' : '문제가 있는 사람인가요?'),
      h('p', {class: 'soft'}, person.restricted ? '다른 사람에게 보이지 않는 상태예요. 언제든 되돌릴 수 있어요.' : '공유를 멈추면 메이트에게 보이지 않고 메이트 기능을 쓸 수 없어요. 본인의 만다라트는 그대로 쓸 수 있고, 언제든 되돌릴 수 있어요.'), share,
      h('h3', {}, '계정 삭제'), h('p', {class: 'soft'}, '삭제를 요청받았을 때 쓰세요. 서버의 만다라트, 사진, 메이트 연결이 모두 지워지고 되돌릴 수 없어요.'), ask, confirm)));
  sheet.setAttribute('aria-labelledby', 'sheet-title');
  if (!sheet.open) sheet.showModal();
}

const reasons = {abuse: '욕설·괴롭힘', sexual: '성적인 내용', violence: '폭력적인 내용', spam: '스팸·광고', other: '기타'};
function reportRow(report) {
  const late = report.open && report.createdAt < Date.now() - day;
  const owner = data.people.find(person => person.id === report.ownerId);
  const photo = report.hasPhoto && report.ownerId ? h('button', {class: 'link', onclick: () => {
    const image = h('img', {src: '/admin/api/photo?id=' + encodeURIComponent(report.id), alt: '신고된 사진'});
    image.onerror = () => { image.remove(); toast('사진이 이미 바뀌었거나 지워졌어요.'); };
    photo.closest('.report').append(image);
    photo.remove();
  }}, '사진 보기') : null;
  return h('li', {class: 'report'},
    h('div', {}, h('p', {class: 'soft'}, h('b', {}, reasons[report.reason] ?? '기타'), ' · ', h('span', {class: late ? 'late' : ''}, ago(report.createdAt) + ' 접수' + (late ? ', 24시간 지남' : ''))),
      h('blockquote', {}, report.title ?? '(지워진 목표)'),
      h('p', {class: 'soft'}, '적은 사람 ', owner ? h('button', {class: 'link', onclick: () => openPerson(owner.id)}, report.owner) : report.owner, ' · 신고한 사람 ' + report.reporter + (report.blocked ? ' (차단함)' : ''), photo && ' · ', photo)),
    h('div', {class: 'actions'}, report.open ? [
      h('button', {class: 'button line', onclick: event => act(event.currentTarget, {action: 'close', id: report.id}, '문제없음으로 처리했어요.')}, '문제없어요'),
      owner && !owner.restricted ? h('button', {class: 'button', onclick: async event => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
          await call('act', {action: 'restrict', id: owner.id});
          await act(button, {action: 'close', id: report.id}, owner.name + '님의 공유를 멈췄어요.');
        } catch (error) { toast(error.message); button.disabled = false; }
      }}, '이 사람 공유 멈추기') : null] :
      [h('span', {class: 'soft'}, '처리함'), h('button', {class: 'button line', onclick: event => act(event.currentTarget, {action: 'reopen', id: report.id}, '다시 확인할 신고로 옮겼어요.')}, '되돌리기')]));
}
function reports() {
  const open = data.reports.filter(report => report.open), closed = data.reports.filter(report => !report.open);
  return [h('div', {class: 'title'}, h('h1', {}, '신고'), h('p', {class: 'soft'}, '신고한 사람에게는 이미 가려져 있어요. 내용을 보고 하나만 고르면 돼요.')),
    open.length ? h('ul', {class: 'list'}, open.map(reportRow)) : h('div', {class: 'empty'}, h('b', {}, '확인할 신고가 없어요'), '새 신고가 들어오면 여기에 나와요.'),
    closed.length ? h('section', {}, h('h2', {}, '처리한 신고'), h('ul', {class: 'list'}, closed.slice(0, 50).map(reportRow))) : ''];
}

const pages = {today, people, reports};
let last;
function render() {
  const page = Object.hasOwn(pages, location.hash.slice(1)) ? location.hash.slice(1) : 'today';
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === '#' + page) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  }
  const open = data.reports.filter(report => report.open).length;
  $('#badge').textContent = open;
  $('#badge').hidden = !open;
  $('#main').replaceChildren(...pages[page]());
  if (last !== undefined && last !== page) { scrollTo(0, 0); $('#main').focus({preventScroll: true}); }
  last = page;
}
async function load(fresh) {
  data = await call('overview' + (fresh ? '?refresh' : ''));
  render();
}
async function start() {
  try { await load(); } catch (error) {
    $('#main').replaceChildren(h('div', {class: 'empty'}, h('b', {}, '불러오지 못했어요'), h('p', {}, error.message), h('button', {class: 'button more', onclick: start}, '다시 시도')));
  }
}

if (document.body.classList.contains('login')) {
  const message = errors[new URLSearchParams(location.search).get('error')];
  if (message) { $('#error').textContent = message; $('#error').hidden = false; }
} else {
  addEventListener('hashchange', () => data && render());
  $('#sheet').addEventListener('click', event => { if (event.target === $('#sheet')) $('#sheet').close(); });
  $('#logout').addEventListener('click', () => call('logout', {}).then(() => { location.href = '/admin'; }, error => toast(error.message)));
  start();
}
