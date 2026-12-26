import {toast} from '../ui/toast';
import {getBoards, saveGoal} from './boards.ts';
import {haptic} from './haptic.ts';
import * as M from './model.ts';

export async function toggleGoal(boardKey: string, id: string) {
  let done = false;
  let full = false;
  try {
    await saveGoal(boardKey, id, goal => {
      if (!M.filled(goal)) return goal;
      done = !goal.doneAt;
      return {...goal, doneAt: done ? new Date().toISOString() : null};
    });
    const board = getBoards().boards.find(item => item.key === boardKey);
    const {total, percent} = board ? M.progress(board) : {total: 0, percent: 0};
    full = done && total >= 8 && percent === 100;
    haptic(done ? 'success' : 'light');
    toast(full ? `${total}칸을 모두 채웠어요! 🎉` : done ? '완료했어요! 🎉' : '완료를 취소했어요.');
  } catch {
    toast('완료 상태를 저장하지 못했어요.');
  }
}
