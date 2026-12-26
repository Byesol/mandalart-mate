// The three ways to start a board. All of them are ordinary boards; only what is written on them (and the look) differs.
import * as M from './model.ts';
import type {Board} from './model.ts';

export type Start = 'goal' | 'log' | 'map';
type Area = [name: string, ...items: string[]];
const slot = (group: number, index: number) => group * 8 + index + 1;

// 64 numbered cells to tick off, in blocks of eight.
export function numbered(board: Board): Board {
  return {...board, goals: board.goals.map((group, index) => ({...group, main: {...M.emptyGoal(), text: slot(index, 0) + '~' + slot(index, 7)},
    actions: group.actions.map((_, position) => ({...M.emptyGoal(), text: String(slot(index, position))}))}))};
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
const logged = (count: number) => {
  const board = numbered(M.createBoard());
  return {...board, core: {...M.emptyGoal(), text: '운동 64번'}, goals: board.goals.map((group, index) => ({...group, actions: group.actions.map((goal, position) =>
    (slot(index, position) <= count ? {...goal, doneAt: '2026-01-01T00:00:00.000Z'} : goal))}))};
};
const mapped = sample('앱 개선', [
  ['디자인', '색 정리', '글자 크기', '아이콘', '첫 화면', '여백'], ['기능', '검색', '알림', '사진', '공유', '위젯'], ['피드백', '리뷰 읽기', '설문', '문의 정리', '인터뷰'],
  ['서버', '속도', '백업', '비용', '보안'], ['홍보', '블로그', '영상', '스토어 문구', '친구 추천'], ['일정', '1월 기획', '2월 개발', '3월 출시'],
  ['경쟁 앱', '장점', '단점', '가격'], ['아이디어', '함께 쓰기', '템플릿', '스티커']
]);

export const examples: {start: Start; tab: string; copy: string; board: Board}[] = [
  {start: 'goal', tab: '목표', copy: '큰 목표를 8개 영역과 할 일로 나눠요.', board: sample('건강한 한 해', [
    ['운동', '주 3회 러닝', '스트레칭', '계단 이용', '주말 등산', '자세 교정'], ['식사', '아침 먹기', '물 2L', '야식 끊기', '채소 먹기', '도시락'],
    ['수면', '12시 전 취침', '7시 기상', '폰 멀리', '낮잠 줄이기'], ['마음', '감사 일기', '명상 5분', '산책', '하루 쉬기'],
    ['공부', '책 월 2권', '영어 10분', '강의 듣기'], ['관계', '부모님 전화', '친구 만나기', '편지 쓰기'], ['돈', '가계부', '월 30% 저축', '구독 정리'], ['취미', '기타 연습', '사진 찍기', '요리']
  ], ['주 3회 러닝', '물 2L', '아침 먹기', '12시 전 취침', '감사 일기', '산책', '영어 10분', '부모님 전화', '가계부', '스트레칭'])},
  {start: 'log', tab: '기록', copy: '한 번 할 때마다 한 칸씩, 64칸을 채워요.', board: logged(29)},
  {start: 'map', tab: '정리', copy: '주제 하나에서 생각을 여덟 갈래로 펼쳐요.', board: {...mapped, settings: {...mapped.settings, lines: true, plain: true}}}
];
