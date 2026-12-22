// Board data model. The stored format is shared with the server backup and the earlier app: do not change it.
export type Goal = {text: string; doneAt: string | null; photo: string | null};
export type Group = {block: number; main: Goal; actions: Goal[]};
export type Board = {version: 1; key: string; onboardingComplete: boolean; core: Goal; goals: Group[]};
export type Collection = {version: 2; active: number; boards: Board[]};
export type Kind = 'core' | 'goal' | 'action';
export type Entry = {goal: Goal; kind: Kind; groupIndex: number | null; id: string};
export type Palette = readonly [tile: string, soft: string, ink: string, strong: string];

export const palettes: readonly Palette[] = [
  ['#d4ef9b', '#eaf6cf', '#191c15', '#c3e17e'],
  ['#ffe28c', '#fff1bc', '#1c1913', '#ffd56b'],
  ['#bce0f7', '#dcf0fc', '#171c20', '#98caee'],
  ['#f8c5b6', '#fadfd5', '#211715', '#f1ae9d'],
  ['#f6f4dd', '#252528', '#212124', '#e4e9aa'],
  ['#f8d3a6', '#fce7d0', '#221b16', '#f5b877'],
  ['#b9ebd9', '#dbf4e9', '#151d19', '#9cdbc2'],
  ['#f3cce4', '#f9e2ef', '#221921', '#e9abc9'],
  ['#d9cef4', '#ebe3f9', '#1b1821', '#c5b3ec']
];
// Block (and cell) positions around the center, in area order.
export const groups = [0, 1, 2, 3, 5, 6, 7, 8];
export const maxText = 48;

export const filled = (goal: Goal) => Boolean(goal.text || goal.photo);
export const goalTitle = (goal: Goal) => goal.text || (goal.photo ? '사진 기록' : '');
export const emptyGoal = (): Goal => ({text: '', doneAt: null, photo: null});

export function createBoard(key = ''): Board {
  return {
    version: 1, key, onboardingComplete: true, core: emptyGoal(),
    goals: groups.map(block => ({block, main: emptyGoal(), actions: groups.map(emptyGoal)}))
  };
}

export function locate(board: Board, id: string): Entry | null {
  if (id === 'core') return {goal: board.core, kind: 'core', groupIndex: null, id};
  const match = /^([0-7]):(main|[0-7])$/.exec(id);
  if (!match) return null;
  const groupIndex = Number(match[1]);
  const group = board.goals[groupIndex];
  return match[2] === 'main' ? {goal: group.main, kind: 'goal', groupIndex, id} :
    {goal: group.actions[Number(match[2])], kind: 'action', groupIndex, id};
}

export function cellId(block: number, position: number): string {
  if (block === 4) return position === 4 ? 'core' : groups.indexOf(position) + ':main';
  return groups.indexOf(block) + ':' + (position === 4 ? 'main' : groups.indexOf(position));
}

export const boardCell = (board: Board, block: number, position: number) => locate(board, cellId(block, position))!;

// Returns a new board; untouched groups and goals keep their identity so unchanged cells don't re-render.
export function withGoal(board: Board, id: string, goal: Goal): Board {
  const entry = locate(board, id);
  if (!entry) return board;
  if (entry.groupIndex === null) return {...board, core: goal};
  return {...board, goals: board.goals.map((group, index) => {
    if (index !== entry.groupIndex) return group;
    if (entry.kind === 'goal') return {...group, main: goal};
    const slot = Number(id.split(':')[1]);
    return {...group, actions: group.actions.map((item, position) => (position === slot ? goal : item))};
  })};
}

export function allEntries(board: Board): Entry[] {
  return [locate(board, 'core')!, ...board.goals.flatMap((group, index) => [
    locate(board, index + ':main')!, ...group.actions.map((_, slot) => locate(board, index + ':' + slot)!)
  ])];
}

export const populatedGoals = (board: Board) => allEntries(board).filter(entry => filled(entry.goal));

export function progress(board: Board) {
  const entries = populatedGoals(board);
  const actions = entries.filter(entry => entry.kind === 'action');
  const completed = entries.filter(entry => entry.goal.doneAt)
    .sort((a, b) => Date.parse(b.goal.doneAt!) - Date.parse(a.goal.doneAt!));
  const done = actions.filter(entry => entry.goal.doneAt).length;
  return {total: actions.length, done, completed, percent: actions.length ? Math.round(done / actions.length * 100) : 0};
}

export function nextGroupSlot(board: Board, groupIndex: number): string | null {
  const group = board.goals[groupIndex];
  if (!filled(group.main)) return groupIndex + ':main';
  const index = group.actions.findIndex(goal => !filled(goal));
  return index >= 0 ? groupIndex + ':' + index : null;
}

export const boardName = (board: Board, index: number) => goalTitle(board.core) || '목표판 ' + (index + 1);
export const groupLabel = (board: Board, index: number) => board.goals[index].main.text || '영역 ' + (index + 1);
export function entryLabel(board: Board, entry: Entry) {
  return entry.kind === 'core' ? '중심 목표' : entry.kind === 'goal' ? '영역 목표' : groupLabel(board, entry.groupIndex!);
}
export const tintOf = (entry: Entry) => (entry.groupIndex === null ? 4 : groups[entry.groupIndex]);

const isGoal = (value: any) => Boolean(value) && typeof value.text === 'string';
const cleanGoal = (goal: any): Goal => ({text: goal.text, doneAt: goal.doneAt || null, photo: goal.photo || null});

// Checks a stored or downloaded collection and fills in fields that very old boards lack. Null when unusable.
export function normalizeCollection(value: any, newKey: () => string): Collection | null {
  if (value?.version !== 2 || !Array.isArray(value.boards) || !value.boards.length) return null;
  const boards: Board[] = [];
  for (const [index, board] of value.boards.entries()) {
    if (board?.version !== 1 || !isGoal(board.core) || !Array.isArray(board.goals) || board.goals.length !== 8) return null;
    for (const group of board.goals) {
      if (!isGoal(group?.main) || !Array.isArray(group.actions) || group.actions.length !== 8 || !group.actions.every(isGoal)) return null;
    }
    boards.push({
      version: 1, key: typeof board.key === 'string' ? board.key : index === 0 ? '' : newKey(), onboardingComplete: true,
      core: cleanGoal(board.core),
      goals: board.goals.map((group: any, slot: number) => ({block: groups[slot], main: cleanGoal(group.main), actions: group.actions.map(cleanGoal)}))
    });
  }
  return {version: 2, active: Math.min(Math.max(0, value.active | 0), boards.length - 1), boards};
}

export function mapPhotos(boards: Board[], change: (photo: string) => string | null): Board[] {
  const apply = (goal: Goal) => (goal.photo ? {...goal, photo: change(goal.photo)} : goal);
  return boards.map(board => ({...board, core: apply(board.core),
    goals: board.goals.map(group => ({...group, main: apply(group.main), actions: group.actions.map(apply)}))}));
}

export const photosOf = (boards: Board[]) => [...new Set(boards.flatMap(allEntries).flatMap(entry => entry.goal.photo ?? []))];

// Hermes on some devices has limited Intl support, so Korean dates are written by hand (device time zone).
export function shortDate(iso: string) {
  const date = new Date(iso);
  return (date.getMonth() + 1) + '월 ' + date.getDate() + '일';
}
export const longDate = (iso: string) => new Date(iso).getFullYear() + '년 ' + shortDate(iso);
export function dateTime(iso: string) {
  const date = new Date(iso);
  const hour = date.getHours();
  return (date.getMonth() + 1) + '. ' + date.getDate() + '. ' + (hour < 12 ? '오전 ' : '오후 ') + (hour % 12 || 12) + ':' +
    String(date.getMinutes()).padStart(2, '0');
}
export function ago(iso: string, now = Date.now()) {
  const minutes = Math.round((now - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(minutes)) return '';
  if (minutes < 1) return '방금';
  if (minutes < 60) return minutes + '분 전';
  if (minutes < 1440) return Math.round(minutes / 60) + '시간 전';
  if (minutes < 10080) return Math.round(minutes / 1440) + '일 전';
  return shortDate(iso);
}

// '을' after a final consonant, '를' otherwise.
export function objectParticle(word: string) {
  const code = (word.trim().slice(-1).charCodeAt(0) || 0) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 === 0 ? '를' : '을';
}
