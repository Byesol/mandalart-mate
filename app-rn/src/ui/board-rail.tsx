import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {addBoard, getBoards, maxBoards, selectBoard, useBoards} from '../lib/boards.ts';
import * as M from '../lib/model.ts';
import {openBoardMenu} from '../sheets/board-menu';
import {openEditor} from '../sheets/goal-editor';
import {Icon} from './icon';
import {T} from './kit';
import {color} from './theme';
import {toast} from './toast';

async function createBoard() {
  if (getBoards().boards.length >= maxBoards) return toast(`목표판은 ${maxBoards}개까지 만들 수 있어요.`);
  try {
    await addBoard();
    openEditor('core');
  } catch {
    toast('새 목표판을 만들지 못했어요.');
  }
}

const select = (index: number) => selectBoard(index).then(() => true, () => { toast('목표판을 바꾸지 못했어요.'); return false; });

export function BoardRail() {
  const {boards, active} = useBoards();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow: 0, marginHorizontal: -4}} contentContainerStyle={styles.rail}>
      {boards.map((board, index) => {
        const on = index === active;
        return (
          <Pressable key={board.key} accessibilityRole="button" accessibilityState={{selected: on}} accessibilityHint={on ? '누르면 목표판 메뉴를 열어요' : undefined}
            accessibilityLabel={M.boardName(board, index) + (board.settings.hidden ? ', 메이트에게 숨김' : '')} style={styles.item}
            onPress={() => { if (on) openBoardMenu(); else void select(index); }}
            onLongPress={() => { void select(index).then(ok => { if (ok) openBoardMenu(); }); }}>
            <View style={[styles.ring, on && {borderColor: '#fff'}]}>
              <View style={[styles.circle, {backgroundColor: on ? M.colorsOf(board)[0][0] : '#2b2b2b'}]}><Icon name="grid" size={19} color={on ? '#111' : M.colorsOf(board)[0][0]} /></View>
              {board.settings.hidden && <View style={styles.hidden}><Icon name="eyeOff" size={11} stroke={2.2} /></View>}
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
  hidden: {position: 'absolute', right: -1, bottom: -1, width: 19, height: 19, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#444'},
  circle: {width: 43, height: 43, borderRadius: 22, alignItems: 'center', justifyContent: 'center'}
});
