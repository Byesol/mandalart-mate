import {toast} from '../ui/toast';
import {getBoards, saveGoal} from './boards.ts';
import {haptic} from './haptic.ts';
import * as M from './model.ts';

// What an empty title in a log becomes: today, such as 26/12/31
export function logTitle() {
  const now = new Date();
  return [now.getFullYear() % 100, now.getMonth() + 1, now.getDate()].map(part => String(part).padStart(2, '0')).join('/');
}

// Said after completing a goal
export function doneMessage(boardKey: string) {
  const board = getBoards().boards.find(item => item.key === boardKey);
  const {total, percent} = board ? M.progress(board) : {total: 0, percent: 0};
  return total >= 8 && percent === 100 ? `${total}칸을 모두 채웠어요! 🎉` : '완료했어요! 🎉';
}

export async function toggleGoal(boardKey: string, id: string) {
  let done = false;
  try {
    await saveGoal(boardKey, id, goal => {
      if (!M.filled(goal)) return goal;
      done = !goal.doneAt;
      return {...goal, doneAt: done ? new Date().toISOString() : null};
    });
    haptic(done ? 'success' : 'light');
    toast(done ? doneMessage(boardKey) : '완료를 취소했어요.');
  } catch {
    toast('완료 상태를 저장하지 못했어요.');
  }
}
