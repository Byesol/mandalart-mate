// What opens when a cell is tapped: mark it done, edit, photo, move, hide, colours, delete.
import {Image, useWindowDimensions} from 'react-native';
import {getBoards, saveBoard, saveGoal, useBoards} from '../lib/boards.ts';
import {haptic} from '../lib/haptic.ts';
import * as M from '../lib/model.ts';
import {choosePhoto} from '../lib/photo.ts';
import {toggleGoal} from '../lib/toggle.ts';
import {Grid} from '../ui/grid';
import {Button, Tile, Tiles} from '../ui/kit';
import {Sheet, sheet} from '../ui/sheet';
import {color} from '../ui/theme';
import {toast} from '../ui/toast';
import {openBoardMenu, openThemes} from './board-menu';
import {openConfirm} from './confirm';
import {openEditor} from './goal-editor';

// An empty cell has nothing to do but write a goal.
export function openCell(id: string) {
  const {boards, active} = getBoards();
  if (M.filled(M.locate(boards[active], id)!.goal)) sheet.open(<CellMenu boardKey={boards[active].key} id={id} />);
  else openEditor(id);
}

export async function moveGoal(boardKey: string, from: string, to: string) {
  try {
    await saveBoard(boardKey, board => M.swapGoals(board, from, to));
    toast(from.endsWith(':main') ? '영역의 위치를 바꿨어요.' : '목표의 위치를 바꿨어요.');
  } catch {
    toast('위치를 바꾸지 못했어요.');
  }
}

function CellMenu({boardKey, id}: {boardKey: string; id: string}) {
  const board = useBoards().boards.find(item => item.key === boardKey);
  if (!board) return null;
  const entry = M.locate(board, id)!;
  const {goal, kind} = entry;
  const secret = board.settings.hiddenGoals.includes(id);
  const unseen = M.isHidden(board, id);
  const back = () => openCell(id);

  async function pickPhoto() {
    try {
      const photo = await choosePhoto('library');
      if (!photo) return;
      await saveGoal(boardKey, id, current => ({...current, photo}));
      toast('사진을 넣었어요.');
    } catch (reason: any) {
      toast(/[가-힣]/.test(reason?.message ?? '') ? reason.message : '사진을 가져오지 못했어요.');
    }
  }
  function toggleHidden() {
    if (board!.settings.hidden) {
      toast('목표판 전체가 숨겨져 있어요. 여기서 먼저 공개해 주세요.');
      return openBoardMenu(back);
    }
    saveBoard(boardKey, current => M.withHidden(current, id, !secret)).then(() => {
      haptic('light');
      sheet.close();
      toast(secret ? '이 칸을 메이트에게 다시 보여요.' : '이 칸을 메이트에게 숨겼어요.');
    }, () => toast('공개 설정을 저장하지 못했어요.'));
  }

  const place = kind === 'action' ? M.entryLabel(board, entry) : kind === 'goal' ? '영역 목표' : '중심 목표';
  return (
    <Sheet title={M.goalTitle(goal)} subtitle={[place, goal.doneAt && M.shortDate(goal.doneAt) + ' 완료', unseen && '메이트에게 숨김'].filter(Boolean).join(' · ')}>
      {goal.photo ? <Image source={{uri: goal.photo}} style={{width: '100%', height: 170, borderRadius: 12, backgroundColor: color.bg, marginBottom: 10}}
        resizeMode="contain" accessibilityLabel="인증 사진" /> : null}
      <Button kind={goal.doneAt ? 'secondary' : 'primary'} icon="check" label={goal.doneAt ? '완료 취소' : '완료하기'} style={{minHeight: 54, borderRadius: 14, marginBottom: 8}}
        onPress={() => { sheet.close(); void toggleGoal(boardKey, id); }} />
      <Tiles>
        <Tile icon="edit" label="수정" onPress={() => openEditor(id)} />
        <Tile icon="image" label={goal.photo ? '사진 바꾸기' : '사진 넣기'} onPress={pickPhoto} />
        {kind !== 'core' && <Tile icon="swap" label="위치 바꾸기" onPress={() => sheet.open(<MovePicker boardKey={boardKey} id={id} />)} />}
        <Tile icon={unseen ? 'eye' : 'eyeOff'} label={unseen ? '메이트에게 보이기' : '메이트에게 숨기기'} onPress={toggleHidden} />
        <Tile icon="palette" label="색 테마" onPress={() => openThemes(back)} />
        <Tile icon="trash" label="삭제" tint={color.danger} onPress={() => openConfirm({
          title: '이 목표를 지울까요?', copy: '목표의 완료 기록과 인증 사진도 함께 삭제돼요.', label: '삭제',
          run: () => saveGoal(boardKey, id, M.emptyGoal), done: '목표를 지웠어요.', back
        })} />
      </Tiles>
    </Sheet>
  );
}

// The same move as dragging, by tapping. Also the way in for screen reader users.
function MovePicker({boardKey, id}: {boardKey: string; id: string}) {
  const board = useBoards().boards.find(item => item.key === boardKey);
  const width = Math.min(useWindowDimensions().width, 500) - 34;
  if (!board) return null;
  return (
    <Sheet title="어디로 옮길까요?" subtitle={id.endsWith(':main') ? '고른 영역과 자리를 바꿔요. 실행 목표도 함께 옮겨져요.' : '고른 칸과 자리를 바꿔요.'}
      footer={<Button label="취소" onPress={() => openCell(id)} />}>
      <Grid board={board} width={width} source={id} onPress={to => { sheet.close(); void moveGoal(boardKey, id, to); }} />
    </Sheet>
  );
}
