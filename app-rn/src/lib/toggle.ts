import {toast} from '../ui/toast';
import {saveGoal} from './boards.ts';
import {haptic} from './haptic.ts';
import {filled} from './model.ts';

export async function toggleGoal(boardKey: string, id: string) {
  let done = false;
  try {
    await saveGoal(boardKey, id, goal => {
      if (!filled(goal)) return goal;
      done = !goal.doneAt;
      return {...goal, doneAt: done ? new Date().toISOString() : null};
    });
    haptic(done ? 'success' : 'light');
    toast(done ? '완료했어요! 🎉' : '완료를 취소했어요.');
  } catch {
    toast('완료 상태를 저장하지 못했어요.');
  }
}
