// Board data model. The stored format is shared with the server backup and earlier apps: only add to it.
// `settings` was added in 1.2; the server keeps it when an older app saves boards without it.
export type Goal = {text: string; doneAt: string | null; photo: string | null};
export type Group = {block: number; main: Goal; actions: Goal[]};
export type Settings = {theme: ThemeName; hidden: boolean; hiddenGoals: string[]; // hidden from mates
  lines?: boolean; // blocks joined to the centre
  log?: boolean; // 64 cells to fill, one each time something is done
  plain?: boolean}; // for sorting out ideas: no completion marks or percentage
export type Board = {version: 1; key: string; onboardingComplete: boolean; core: Goal; goals: Group[]; settings: Settings};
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
const mix = (from: string, to: string, amount: number) => '#' + [1, 3, 5].map(at => {
  const [a, b] = [from, to].map(hex => parseInt(hex.slice(at, at + 2), 16));
  return Math.round(a + (b - a) * amount).toString(16).padStart(2, '0');
}).join('');
// Tiles stay light because the text on them is dark.
const palette = (...tiles: string[]): readonly Palette[] =>
  tiles.map(tile => [tile, mix(tile, '#ffffff', 0.48), mix(tile, '#121212', 0.91), mix(tile, '#000000', 0.1)] as const);
export const themes = {
  pastel: {name: '파스텔', palettes},
  vivid: {name: '비비드', palettes: palette('#c6f04f', '#ffd23f', '#6fc8ff', '#ff9d7a', '#fffbe0', '#ffb347', '#63e6be', '#ff9fd6', '#b9a2ff')},
  ocean: {name: '바다', palettes: palette('#a9dcf5', '#b5e6e8', '#c3d4fb', '#93c9ee', '#e3f3fb', '#bfe9dc', '#a8c4f3', '#cfe3f8', '#93dadb')},
  forest: {name: '숲', palettes: palette('#cfe8a0', '#b0daac', '#dfe3a0', '#9fd0b1', '#f0f3df', '#c0d89c', '#d9cfa6', '#b9e2c6', '#a3cb94')},
  sunset: {name: '노을', palettes: palette('#ffcf9a', '#ffb39b', '#f9c3c9', '#ffe09a', '#fff1e2', '#f6abb2', '#ffc7b0', '#f3cfe0', '#ffd7a8')},
  berry: {name: '베리', palettes: palette('#e8c1ee', '#f7bfd6', '#cfc4f7', '#f3a9c4', '#fbeef6', '#dcb2ea', '#f9cfdc', '#c6b8f0', '#efb8e0')},
  coffee: {name: '커피', palettes: palette('#e6cdb2', '#dcb99a', '#ecd9b8', '#d3b49c', '#f8f0e4', '#e0c4a0', '#d9c3b0', '#eadbc8', '#cfae8e')},
  mono: {name: '모노', palettes: palette('#e4e4e1', '#d2d2ce', '#dcdcd8', '#c4c4c0', '#f7f7f4', '#cdcdc9', '#e0e0dc', '#bfbfbb', '#d7d7d3')}
};
export type ThemeName = keyof typeof themes;
export const themeName = (value: unknown): ThemeName => (typeof value === 'string' && Object.hasOwn(themes, value) ? value as ThemeName : 'pastel');
export const isPlain = (board: Board) => board.settings.plain === true;
// Boards from before the setting existed are known by their numbered areas.
export const isLog = (board: Board) => !isPlain(board) && (board.settings.log === true || board.goals.every(group => /^\d+~\d+$/.test(group.main.text)));
export const wordsOf = (board: Board) => (isLog(board) ? {core: '기록 이름', area: '구간', action: '기록'} : isPlain(board) ? {core: '가운데 주제', area: '갈래', action: '내용'} : {core: '중심 목표', area: '영역 목표', action: '실행 목표'});
export const colorsOf = (board: Board) => themes[board.settings.theme].palettes;

// Block (and cell) positions around the center, in area order.
export const groups = [0, 1, 2, 3, 5, 6, 7, 8];
export const maxText = 48;

export const filled = (goal: Goal) => Boolean(goal.text || goal.photo);
export const goalTitle = (goal: Goal) => goal.text || (goal.photo ? '사진 기록' : '');
export const emptyGoal = (): Goal => ({text: '', doneAt: null, photo: null});

const defaultSettings = (): Settings => ({theme: 'pastel', hidden: false, hiddenGoals: []});
export function createBoard(key = ''): Board {
  return {
    version: 1, key, onboardingComplete: true, core: emptyGoal(),
    goals: groups.map(block => ({block, main: emptyGoal(), actions: groups.map(emptyGoal)})),
    settings: defaultSettings()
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

// Actions trade places with any action. Areas trade places together with their actions. The centre stays.
export function canSwap(from: string, to: string) {
  const kind = (id: string) => (id === 'core' ? 'core' : id.endsWith(':main') ? 'area' : 'action');
  return from !== to && kind(from) !== 'core' && kind(from) === kind(to);
}
export function swapGoals(board: Board, from: string, to: string): Board {
  if (!canSwap(from, to)) return board;
  let next: Board;
  let moved: (id: string) => string;
  if (from.endsWith(':main')) {
    const [a, b] = [Number(from[0]), Number(to[0])];
    // `block` is the place on the board, so it stays while the contents move.
    const put = (source: Group, block: number): Group => ({...source, block});
    next = {...board, goals: board.goals.map((group, index) => (index === a ? put(board.goals[b], group.block) : index === b ? put(board.goals[a], group.block) : group))};
    moved = id => (id.startsWith(a + ':') ? b + id.slice(1) : id.startsWith(b + ':') ? a + id.slice(1) : id);
  } else {
    next = withGoal(withGoal(board, from, locate(board, to)!.goal), to, locate(board, from)!.goal);
    moved = id => (id === from ? to : id === to ? from : id);
  }
  return {...next, settings: {...board.settings, hiddenGoals: board.settings.hiddenGoals.map(moved)}};
}

export const isHidden = (board: Board, id: string) => board.settings.hidden || board.settings.hiddenGoals.includes(id);
export function withHidden(board: Board, id: string, hidden: boolean): Board {
  const rest = board.settings.hiddenGoals.filter(item => item !== id);
  return {...board, settings: {...board.settings, hiddenGoals: hidden ? [...rest, id] : rest}};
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
  const total = isLog(board) ? 64 : actions.length;
  return {total, done, completed, percent: total ? Math.round(done / total * 100) : 0};
}

export function nextGroupSlot(board: Board, groupIndex: number): string | null {
  const group = board.goals[groupIndex];
  if (!filled(group.main)) return groupIndex + ':main';
  const index = group.actions.findIndex(goal => !filled(goal));
  return index >= 0 ? groupIndex + ':' + index : null;
}

export const boardName = (board: Board, index: number) => goalTitle(board.core) || '만다라트 ' + (index + 1);
export const groupLabel = (board: Board, index: number) => board.goals[index].main.text || '영역 ' + (index + 1);
export function entryLabel(board: Board, entry: Entry) {
  return entry.kind === 'core' ? wordsOf(board).core : entry.kind === 'goal' ? wordsOf(board).area : groupLabel(board, entry.groupIndex!);
}
export const tintOf = (entry: Entry) => (entry.groupIndex === null ? 4 : groups[entry.groupIndex]);

const isGoal = (value: any) => Boolean(value) && typeof value.text === 'string';
const cleanGoal = (goal: any): Goal => ({text: goal.text, doneAt: goal.doneAt || null, photo: goal.photo || null});

function cleanSettings(value: any): Settings {
  return {theme: themeName(value?.theme), hidden: value?.hidden === true, 
    // The first version of the look saved one word for both
    ...(value?.lines === true || value?.look === 'map' ? {lines: true} : {}), ...(value?.log === true ? {log: true} : {}), ...(value?.plain === true || value?.look === 'map' ? {plain: true} : {}),
    hiddenGoals: Array.isArray(value?.hiddenGoals) ? [...new Set<string>(value.hiddenGoals.filter((id: unknown) => typeof id === 'string' && /^(?:core|[0-7]:(?:main|[0-7]))$/.test(id)))] : []};
}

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
      goals: board.goals.map((group: any, slot: number) => ({block: groups[slot], main: cleanGoal(group.main), actions: group.actions.map(cleanGoal)})),
      settings: cleanSettings(board.settings)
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
