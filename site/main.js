// When the Android app is out, put its address here: https://play.google.com/store/apps/details?id=io.github.byesol.mandalartmate
const PLAY = '';
// Until then, invited testers install from the same store page (it opens only for them). JOIN is the "copy link" address on
// the Testers tab in Play Console, where they accept first; while it is empty the site says to use the link they were sent.
const TESTING = 'https://play.google.com/store/apps/details?id=io.github.byesol.mandalartmate';
const JOIN = '';
const APPLE = 'https://apps.apple.com/kr/app/id6849752161';
{
  const $ = (query, root = document) => root.querySelector(query), $$ = (query, root = document) => [...root.querySelectorAll(query)];
  const apple = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.050 12.540c-.03-2.850 2.330-4.220 2.440-4.290-1.330-1.940-3.4-2.210-4.130-2.240-1.760-.18-3.430 1.030-4.320 1.030-.89 0-2.270-1.010-3.730-.98-1.920.03-3.690 1.120-4.680 2.830-1.990 3.460-.51 8.590 1.430 11.4.95 1.380 2.080 2.920 3.570 2.870 1.430-.06 1.970-.93 3.7-.93s2.220.93 3.730.9c1.540-.03 2.520-1.4 3.460-2.790 1.090-1.6 1.540-3.150 1.570-3.230-.03-.01-3.010-1.160-3.040-4.570zM14.2 4.140c.79-.96 1.320-2.290 1.180-3.610-1.140.05-2.510.76-3.330 1.710-.73.85-1.370 2.2-1.2 3.5 1.270.1 2.560-.64 3.350-1.600z"/></svg>';
  const play = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 2.800c-.6.3-1 .9-1 1.700v15c0 .8.4 1.4 1 1.700L14.2 12zM15.6 13.400l-8.7 8.7 11.2-6.300zM18.1 8.2 6.9 1.900l8.7 8.700zM19.6 9.1 16.9 12l2.7 2.9 2.1-1.200c1.3-.8 1.3-2.6 0-3.400z"/></svg>';
  for (const row of $$('.stores')) row.innerHTML =
    `<a class="store" href="${APPLE}">${apple}<span><small>iPhone</small><b>App Store에서 받기</b></span></a>` +
    (PLAY ? `<a class="store" href="${PLAY}">${play}<span><small>Android</small><b>Google Play에서 받기</b></span></a>`
      : TESTING ? `<a class="store soon" href="#tester">${play}<span><small>Android</small><b>테스터로 써보기</b></span></a>`
      : `<div class="store soon">${play}<span><small>Google Play</small><b>출시 준비 중</b></span></div>`);

  if (TESTING && !PLAY) {
    const step = (title, text, url, label) => `<li><div><h3>${title}</h3><p>${text}</p></div>${url ? `<a class="pill" href="${url}">${label}</a>` : ''}</li>`;
    $('#tester').hidden = false;
    $('#tester ol').innerHTML =
      step('테스트에 참여해요', JOIN ? '초대받은 Google 계정으로 열고 참여 버튼을 눌러 주세요.' : '따로 받은 참여 링크를 초대받은 Google 계정으로 열고 참여 버튼을 눌러 주세요.', JOIN, '참여하기') +
      step('Play 스토어에서 설치해요', '참여를 마친 계정에서만 열려요. ‘찾을 수 없음’이 나오면 계정을 확인해 주세요.', TESTING, '설치하기');
  }

  // Nine colours by position on the board, the middle one for the goal itself: the app's own themes
  const themes = {
    파스텔: ['#d4ef9b', '#ffe28c', '#bce0f7', '#f8c5b6', '#f6f4dd', '#f8d3a6', '#b9ebd9', '#f3cce4', '#d9cef4'],
    비비드: ['#c6f04f', '#ffd23f', '#6fc8ff', '#ff9d7a', '#fffbe0', '#ffb347', '#63e6be', '#ff9fd6', '#b9a2ff'],
    바다: ['#a9dcf5', '#b5e6e8', '#c3d4fb', '#93c9ee', '#e3f3fb', '#bfe9dc', '#a8c4f3', '#cfe3f8', '#93dadb'],
    숲: ['#cfe8a0', '#b0daac', '#dfe3a0', '#9fd0b1', '#f0f3df', '#c0d89c', '#d9cfa6', '#b9e2c6', '#a3cb94'],
    노을: ['#ffcf9a', '#ffb39b', '#f9c3c9', '#ffe09a', '#fff1e2', '#f6abb2', '#ffc7b0', '#f3cfe0', '#ffd7a8'],
    베리: ['#e8c1ee', '#f7bfd6', '#cfc4f7', '#f3a9c4', '#fbeef6', '#dcb2ea', '#f9cfdc', '#c6b8f0', '#efb8e0'],
    커피: ['#e6cdb2', '#dcb99a', '#ecd9b8', '#d3b49c', '#f8f0e4', '#e0c4a0', '#d9c3b0', '#eadbc8', '#cfae8e'],
    모노: ['#e4e4e1', '#d2d2ce', '#dcdcd8', '#c4c4c0', '#f7f7f4', '#cdcdc9', '#e0e0dc', '#bfbfbb', '#d7d7d3']
  };
  const light = hex => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * .5 + 127.5).toString(16).padStart(2, '0')).join('');

  const goal = {core: '건강한 한\u00a0해', areas: [
    ['운동', '주 3회 러닝', '스트레칭', '계단 이용', '주말 등산', '자세 교정', '수영 배우기', '홈트 10분', '만 보 걷기'],
    ['식사', '아침 먹기', '물 2L', '야식 끊기', '채소 먹기', '도시락', '커피 줄이기', '천천히 먹기', '과일'],
    ['수면', '12시 취침', '7시 기상', '폰 멀리', '낮잠 줄이기', '암막 커튼', '차 마시기', '조명 낮추기', '이불 빨래'],
    ['마음', '감사 일기', '명상 5분', '산책', '하루 쉬기', '일기 쓰기', '거절하기', '음악 듣기', '심호흡'],
    ['공부', '책 월 2권', '영어 10분', '강의 듣기', '자격증', '신문 읽기', '필사', '단어 외우기', '복습'],
    ['관계', '부모님 전화', '친구 만나기', '편지 쓰기', '생일 챙기기', '가족 여행', '안부 묻기', '칭찬하기', '함께 식사'],
    ['돈', '가계부', '30% 저축', '구독 정리', '비상금', '포인트', '중고 판매', '충동 줄이기', '용돈 정하기'],
    ['취미', '기타 연습', '사진 찍기', '요리', '전시회', '캠핑', '그림', '퍼즐', '영화 보기']]};
  const ideas = {core: '앱 개선', areas: [
    ['디자인', '색 정리', '글자 크기', '아이콘', '첫 화면', '여백'], ['기능', '검색', '알림', '사진', '공유', '위젯'], ['피드백', '리뷰 읽기', '설문', '문의 정리', '인터뷰'],
    ['서버', '속도', '백업', '비용', '보안'], ['홍보', '블로그', '영상', '스토어 문구'], ['일정', '1월 기획', '2월 개발', '3월 출시'], ['경쟁 앱', '장점', '단점', '가격'], ['아이디어', '함께 쓰기', '템플릿', '스티커']]};
  const start = new Set(['0:1', '0:4', '0:7', '1:1', '1:2', '1:4', '2:1', '3:1', '3:3', '3:4', '4:2', '5:1', '5:4', '6:1', '6:3', '7:1', '7:4']);
  let done = new Set(start);

  // `fill` is how many cells are written: 1, 9 (goal and areas) or all
  function grid({core, areas}, colors, {fill = 81, press = false} = {}) {
    const around = [0, 1, 2, 3, -1, 4, 5, 6, 7];
    return '<div class="grid">' + around.map((area, block) => '<div class="block">' + around.map((spot, position) => {
      const main = block === 4 || position === 4, color = colors[block === 4 ? position : block];
      const text = block === 4 ? (position === 4 ? core : fill > 1 ? areas[spot][0] : '') : fill < 81 ? '' : position === 4 ? areas[area][0] : areas[area][spot + 1];
      const style = text ? ` style="background:${main ? color : light(color)}"` : '';
      if (!press || main || !text) return `<div class="cell${main ? ' main' : ''}"${style}>${text ?? ''}</div>`;
      const id = area + ':' + (spot + 1);
      return `<button type="button" class="cell" data-id="${id}" aria-pressed="${done.has(id)}"${style}>${text}</button>`;
    }).join('') + '</div>').join('') + '</div>';
  }
  const pastel = themes.파스텔;
  // Eight short lines from the middle block to the others, as in the app
  const rays = '<svg class="rays" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
    [[36, 36, 31, 31], [50, 35.5, 50, 31], [64, 36, 69, 31], [35.5, 50, 31, 50], 0, [64.5, 50, 69, 50], [36, 64, 31, 69], [50, 64.5, 50, 69], [64, 64, 69, 69]]
      .map((l, i) => l && `<path d="M${l[0]} ${l[1]}L${l[2]} ${l[3]}" stroke="${pastel[i]}" stroke-width="5" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`).filter(Boolean).join('') + '</svg>';

  const board = $('#play');
  const uses = {목표: '칸을 눌러 완료해 보세요', 기록: '운동할 때마다 사진 한 장씩, 64일의 기록이에요', 정리: '주제 하나에서 여덟 갈래로 펼쳤어요'};
  let use = '목표';
  function meter() {
    const [n, name] = use === '목표' ? [done.size, goal.core] : use === '기록' ? [64, '오운완인증'] : [0, ideas.core];
    $('#name').textContent = name;
    $('#count').textContent = use === '정리' ? '여덟 갈래' : n === 64 ? '64칸을 모두 채웠어요' : `64칸 중 ${n}칸 완료`;
    $('#bar').style.transform = `scaleX(${n / 64})`;
    $('#hint').textContent = uses[use];
  }
  function show(next) {
    use = next;
    board.innerHTML = use === '기록' ? '<img class="photo" src="img/photos.webp" width="1065" height="1136" alt="운동 사진 64장과 날짜로 채운 만다라트">'
      : use === '목표' ? grid(goal, pastel, {press: true}) : grid(ideas, pastel) + rays;
    for (const button of $$('.tabs button')) button.setAttribute('aria-pressed', button.textContent === use);
    meter();
  }
  $('.tabs').innerHTML = Object.keys(uses).map(name => `<button type="button" id="use-${Object.keys(uses).indexOf(name)}">${name}</button>`).join('');
  $('.tabs').addEventListener('click', event => { if (event.target.matches('button')) show(event.target.textContent); });
  board.addEventListener('click', event => {
    const cell = event.target.closest('button.cell');
    if (!cell) return;
    const {id} = cell.dataset;
    if (!done.delete(id)) done.add(id);
    cell.setAttribute('aria-pressed', done.has(id));
    meter();
  });
  show(use);

  for (const mini of $$('.mini')) mini.innerHTML = grid(goal, pastel, {fill: Number(mini.dataset.fill)});

  const dye = name => {
    $('#dye').innerHTML || ($('#dye').innerHTML = grid(goal, themes[name]));
    $$('#dye .block').forEach((block, b) => $$('.cell', block).forEach((cell, p) => {
      const color = themes[name][b === 4 ? p : b];
      cell.style.background = b === 4 || p === 4 ? color : light(color);
    }));
    for (const button of $$('.swatches button')) button.setAttribute('aria-pressed', button.dataset.name === name);
  };
  $('.swatches').innerHTML = Object.entries(themes).map(([name, colors], i) =>
    `<button type="button" id="theme-${i}" data-name="${name}"><span class="dots" aria-hidden="true">${colors.map(color => `<i style="background:${color}"></i>`).join('')}</span>${name}</button>`).join('');
  $('.swatches').addEventListener('click', event => { const button = event.target.closest('button'); if (button) dye(button.dataset.name); });
  dye('비비드');
}
