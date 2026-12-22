import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {addBoard, deleteBoard, getBoards, maxBoards, selectBoard, useBoards} from '../lib/boards.ts';
import * as M from '../lib/model.ts';
import {openConfirm} from '../sheets/confirm';
import {openEditor} from '../sheets/goal-editor';
import {Icon} from './icon';
import {Button, T} from './kit';
import {Sheet, sheet} from './sheet';
import {color} from './theme';
import {toast} from './toast';

function openBoardMenu(index: number) {
  const {boards} = getBoards();
  const board = boards[index];
  const name = M.boardName(board, index);
  sheet.open(
    <Sheet title={name} subtitle={`목표판 ${index + 1} / ${boards.length}`} footer={<>
      {boards.length > 1 && <Button label="이 목표판 삭제" kind="danger" style={{marginRight: 'auto'}} onPress={() => openConfirm({
        title: `"${name}" 목표판을 지울까요?`,
        copy: '이 판의 목표와 완료 기록, 사진이 모두 삭제되고 되돌릴 수 없어요. 메이트에게 공개한 이 판의 목표도 사라져요.',
        label: '삭제', run: () => deleteBoard(board.key), done: '목표판을 지웠어요.', back: () => openBoardMenu(index)
      })} />}
      <Button label="중심 목표 편집" kind="primary" onPress={() => openEditor('core')} />
    </>}>
      <T size={14} c={color.muted} style={{lineHeight: 22}}>메이트 탭의 “내 목표 공개”에서 이 목표판의 목표도 골라 공개할 수 있어요.</T>
    </Sheet>
  );
}

async function createBoard() {
  if (getBoards().boards.length >= maxBoards) return toast(`목표판은 ${maxBoards}개까지 만들 수 있어요.`);
  try {
    await addBoard();
    openEditor('core');
  } catch {
    toast('새 목표판을 만들지 못했어요.');
  }
}

export function BoardRail() {
  const {boards, active} = useBoards();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow: 0, marginHorizontal: -4}} contentContainerStyle={styles.rail}>
      {boards.map((board, index) => {
        const on = index === active;
        return (
          <Pressable key={board.key} accessibilityRole="button" accessibilityState={{selected: on}} accessibilityHint={on ? '누르면 목표판 메뉴를 열어요' : undefined}
            accessibilityLabel={M.boardName(board, index)} style={styles.item}
            onPress={() => (on ? openBoardMenu(index) : selectBoard(index).catch(() => toast('목표판을 바꾸지 못했어요.')))}>
            <View style={[styles.ring, on && {borderColor: '#fff'}]}>
              <View style={[styles.circle, {backgroundColor: on ? '#fbfbf3' : '#2b2b2b'}]}><Icon name="grid" size={19} color={on ? '#111' : color.ink} /></View>
            </View>
            <T size={12.2} w={700} c={on ? color.ink : color.muted} numberOfLines={1}>{M.boardName(board, index)}</T>
          </Pressable>
        );
      })}
      <Pressable accessibilityRole="button" accessibilityLabel="새 목표판" style={styles.item} onPress={createBoard}>
        <View style={styles.ring}><View style={[styles.circle, {borderWidth: 2, borderColor: '#555', backgroundColor: color.surface}]}><Icon name="plus" size={19} /></View></View>
        <T size={12.2} w={700} c={color.muted}>새 목표판</T>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  rail: {gap: 8, paddingBottom: 10},
  item: {alignItems: 'center', gap: 4, minWidth: 62, maxWidth: 88},
  ring: {padding: 2, borderWidth: 2, borderColor: 'transparent', borderRadius: 30},
  circle: {width: 43, height: 43, borderRadius: 22, alignItems: 'center', justifyContent: 'center'}
});
