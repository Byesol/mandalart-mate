// The three ways to start a board. All of them are ordinary boards; only what is written on them (and the look) differs.
import * as M from './model.ts';
import type {Board} from './model.ts';

export type Start = 'goal' | 'log' | 'map';
type Area = [name: string, ...items: string[]];

// Blocks of eight empty cells, named by the numbers they hold.
export function numbered(board: Board): Board {
  return {...board, settings: {...board.settings, log: true}, goals: board.goals.map((group, index) => ({...group, main: {...M.emptyGoal(), text: `${index * 8 + 1}~${index * 8 + 8}`}}))};
}
export function startBoard(start: Start, key: string): Board {
  const board = M.createBoard(key);
  return start === 'log' ? numbered(board) : start === 'map' ? {...board, settings: {...board.settings, lines: true, plain: true}} : board;
}

function sample(core: string, areas: Area[], done: string[] = []): Board {
  const goal = (text = '') => ({...M.emptyGoal(), text, doneAt: done.includes(text) ? '2026-01-01T00:00:00.000Z' : null});
  const board = M.createBoard();
  return {...board, core: goal(core), goals: board.goals.map((group, index) => ({...group, main: goal(areas[index]?.[0]),
    actions: group.actions.map((_, position) => goal(areas[index]?.[position + 1]))}))};
}
const mapped = sample('앱 개선', [
  ['디자인', '색 정리', '글자 크기', '아이콘', '첫 화면', '여백'], ['기능', '검색', '알림', '사진', '공유', '위젯'], ['피드백', '리뷰 읽기', '설문', '문의 정리', '인터뷰'],
  ['서버', '속도', '백업', '비용', '보안'], ['홍보', '블로그', '영상', '스토어 문구', '친구 추천'], ['일정', '1월 기획', '2월 개발', '3월 출시'],
  ['경쟁 앱', '장점', '단점', '가격'], ['아이디어', '함께 쓰기', '템플릿', '스티커']
]);

// What Shohei Ohtani wrote in high school, translated. Used to explain what a mandalart is.
const written = sample('8구단 드래프트 1순위', [
  ['몸 만들기', '몸 관리', '영양제 먹기', 'FSQ 90kg', '유연성', 'RSQ 130kg', '스태미나', '가동 범위', '저녁 7 아침 3공기'],
  ['제구', '인스텝 개선', '몸통 강화', '축 흔들지 않기', '릴리즈 포인트 안정', '불안정 없애기', '하체 강화', '몸을 열지 않기', '멘탈 컨트롤'],
  ['구위', '각도 만들기', '위에서 공 던지기', '손목 강화', '힘 모으기', '하반신 주도', '볼을 앞에서 릴리즈', '회전수 증가', '가동력'],
  ['멘탈', '뚜렷한 목표와 목적', '일희일비 않기', '머리는 차갑게 심장은 뜨겁게', '핀치에 강하게', '분위기에 휩쓸리지 않기', '마음의 파도 안 만들기', '승리에 대한 집념', '동료를 배려하는 마음'],
  ['스피드 160km', '축을 돌리기', '하체 강화', '체중 증가', '몸통 강화', '어깨 주변 강화', '가동력', '라이너 캐치볼', '피칭 늘리기'],
  ['인간성', '감성', '사랑받는 사람', '계획성', '배려', '감사', '예의', '신뢰받는 사람', '지속력'],
  ['운', '인사하기', '쓰레기 줍기', '부실 청소', '물건을 소중히', '심판을 대하는 태도', '긍정적 사고', '응원받는 사람', '책 읽기'],
  ['변화구', '카운트볼 늘리기', '포크볼 완성', '슬라이더 구위', '늦게 낙차가 있는 커브', '좌타자 결정구', '직구와 같은 폼', '볼 던질 때 제구', '거리를 상상하기']
]);
export const famous: Board = {...written, settings: {...written.settings, theme: 'vivid', lines: true, plain: true}};

export const examples: {start: Start; tab: string; copy: string; board?: Board}[] = [
  {start: 'goal', tab: '목표', copy: '큰 목표를 8개 영역과 할 일로 나눠요.', board: sample('건강한 한 해', [
    ['운동', '주 3회 러닝', '스트레칭', '계단 이용', '주말 등산', '자세 교정'], ['식사', '아침 먹기', '물 2L', '야식 끊기', '채소 먹기', '도시락'],
    ['수면', '12시 전 취침', '7시 기상', '폰 멀리', '낮잠 줄이기'], ['마음', '감사 일기', '명상 5분', '산책', '하루 쉬기'],
    ['공부', '책 월 2권', '영어 10분', '강의 듣기'], ['관계', '부모님 전화', '친구 만나기', '편지 쓰기'], ['돈', '가계부', '월 30% 저축', '구독 정리'], ['취미', '기타 연습', '사진 찍기', '요리']
  ], ['주 3회 러닝', '물 2L', '아침 먹기', '12시 전 취침', '감사 일기', '산책', '영어 10분', '부모님 전화', '가계부', '스트레칭'])},
  {start: 'log', tab: '기록', copy: '한 번 할 때마다 한 칸씩, 64칸을 채워요.'}, // shown as a picture
  {start: 'map', tab: '정리', copy: '주제 하나에서 생각을 여덟 갈래로 펼쳐요.', board: {...mapped, settings: {...mapped.settings, lines: true, plain: true}}}
];
