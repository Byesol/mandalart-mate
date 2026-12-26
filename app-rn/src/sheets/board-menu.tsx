// Everything about a whole board: name, colours, who sees it, order, deletion.
import {Pressable, StyleSheet, View} from 'react-native';
import {deleteBoard, getBoards, moveBoard, saveBoard, useBoards} from '../lib/boards.ts';
import {haptic} from '../lib/haptic.ts';
import * as M from '../lib/model.ts';
import type {Board, Settings, ThemeName} from '../lib/model.ts';
import {Button, CheckLine, T, Tile, Tiles} from '../ui/kit';
import {Sheet, sheet} from '../ui/sheet';
import {color} from '../ui/theme';
import {toast} from '../ui/toast';
import {openConfirm} from './confirm';
import {openEditor} from './goal-editor';

const setHidden = (key: string, hidden: boolean) =>
  saveBoard(key, board => ({...board, settings: {...board.settings, hidden}})).catch(() => toast('공개 설정을 저장하지 못했어요.'));

export const openBoardMenu = (back?: () => void) => sheet.open(<BoardMenu boardKey={getBoards().boards[getBoards().active].key} back={back} />);
function BoardMenu({boardKey, back}: {boardKey: string; back?: () => void}) {
  const {boards} = useBoards();
  const index = boards.findIndex(item => item.key === boardKey);
  const board = boards[index];
  if (!board) return null;
  const name = M.boardName(board, index);
  const move = (step: -1 | 1) => () => { haptic('light'); moveBoard(boardKey, step).catch(() => toast('순서를 바꾸지 못했어요.')); };
  return (
    <Sheet title={name} subtitle={`목표판 ${index + 1} / ${boards.length}`} footer={back && <Button label="뒤로" onPress={back} />}>
      <Tiles>
        <Tile icon="edit" label="이름 수정" onPress={() => openEditor('core')} />
        <Tile icon="palette" label="꾸미기" onPress={() => openThemes(() => openBoardMenu(back))} />
        {boards.length > 1 && <>
          <Tile icon="trash" label="삭제" tint={color.danger} onPress={() => openConfirm({
            title: `"${name}" 목표판을 지울까요?`,
            copy: '이 판의 목표와 완료 기록, 사진이 모두 삭제되고 되돌릴 수 없어요. 메이트에게도 더는 보이지 않아요.',
            label: '삭제', run: () => deleteBoard(boardKey), done: '목표판을 지웠어요.', back: () => openBoardMenu(back)
          })} />
          <Tile icon="back" label="앞으로 옮기기" disabled={index === 0} onPress={move(-1)} />
          <Tile icon="chevron" label="뒤로 옮기기" disabled={index === boards.length - 1} onPress={move(1)} />
        </>}
      </Tiles>
      <CheckLine checked={!board.settings.hidden} onChange={on => setHidden(boardKey, !on)} label="메이트에게 이 목표판 공개" style={{marginTop: 8}} />
      <T size={13} c={color.muted} style={{lineHeight: 20}}>{hiddenNote(board)}</T>
    </Sheet>
  );
}

function hiddenNote(board: Board) {
  const count = M.populatedGoals(board).filter(entry => board.settings.hiddenGoals.includes(entry.id)).length;
  return board.settings.hidden ? '이 목표판은 메이트에게 전혀 보이지 않아요.' : count ? `${count}칸은 따로 숨겨져 있어요. 칸을 누르면 바꿀 수 있어요.` : '일부만 숨기려면 목표판에서 칸을 눌러 주세요.';
}

export const openVisibility = () => sheet.open(<Visibility />);
function Visibility() {
  const {boards} = useBoards();
  return (
    <Sheet title="내 목표판 공개" subtitle="체크한 목표판은 연결된 모든 메이트에게 보여요. 칸 하나만 숨기려면 홈에서 그 칸을 눌러 주세요.">
      <View style={styles.list}>
        {boards.map((board, index) => {
          const count = M.populatedGoals(board).filter(entry => board.settings.hiddenGoals.includes(entry.id)).length;
          return <CheckLine key={board.key} checked={!board.settings.hidden} onChange={on => setHidden(board.key, !on)} label={M.boardName(board, index)}
            detail={!board.settings.hidden && count ? `${count}칸 숨김` : undefined} style={index ? styles.divided : undefined} />;
        })}
      </View>
    </Sheet>
  );
}

export const openThemes = (back?: () => void) => sheet.open(<Themes boardKey={getBoards().boards[getBoards().active].key} back={back} />);
function Themes({boardKey, back}: {boardKey: string; back?: () => void}) {
  const {boards} = useBoards();
  const board = boards.find(item => item.key === boardKey);
  if (!board) return null;
  const change = (next: Partial<Settings>) => {
    haptic('light');
    saveBoard(boardKey, current => ({...current, settings: {...current.settings, ...next}})).catch(() => toast('꾸미기를 저장하지 못했어요.'));
  };
  return (
    <Sheet title="꾸미기" subtitle={`"${M.boardName(board, boards.indexOf(board))}" 목표판에 바로 적용돼요.`} footer={back && <Button label="뒤로" onPress={back} />}>
      <T size={13} w={700} c={color.muted} style={styles.label}>모양</T>
      <View accessibilityRole="radiogroup" style={styles.themes}>
        {([[undefined, '기본', '완료 표시와 진행률'], ['map', '정리용', '완료 표시 없이 갈래로 연결']] as const).map(([look, name, detail]) => {
          const on = board.settings.look === look;
          return (
            <Pressable key={name} accessibilityRole="radio" accessibilityState={{checked: on}} accessibilityLabel={name} onPress={() => change({look})}
              style={[styles.theme, {flexBasis: '45%', gap: 3}, on && {borderColor: color.accent}]}>
              <T size={14.5} w={700} c={on ? color.accent : color.ink}>{name}</T>
              <T size={12} c={color.muted}>{detail}</T>
            </Pressable>
          );
        })}
      </View>
      <T size={13} w={700} c={color.muted} style={[styles.label, {marginTop: 14}]}>색</T>
      <View accessibilityRole="radiogroup" style={styles.themes}>
        {(Object.keys(M.themes) as ThemeName[]).map(theme => {
          const on = board.settings.theme === theme;
          return (
            <Pressable key={theme} accessibilityRole="radio" accessibilityState={{checked: on}} accessibilityLabel={M.themes[theme].name} onPress={() => change({theme})}
              style={[styles.theme, on && {borderColor: color.accent}]}>
              <View style={styles.swatch}>{M.themes[theme].palettes.map(([tile], index) => <View key={index} style={[styles.dot, {backgroundColor: tile}]} />)}</View>
              <T size={13} w={700} c={on ? color.accent : color.ink}>{M.themes[theme].name}</T>
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: {paddingHorizontal: 12, borderWidth: 1, borderColor: color.line, borderRadius: 10, backgroundColor: color.bg},
  divided: {borderTopWidth: 1, borderTopColor: color.line},
  themes: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  theme: {flexGrow: 1, flexBasis: '22%', alignItems: 'center', gap: 7, paddingVertical: 11, borderRadius: 14, borderWidth: 2, borderColor: '#282828', backgroundColor: '#282828'},
  label: {marginBottom: 7},
  swatch: {width: 50, height: 50, flexDirection: 'row', flexWrap: 'wrap', gap: 2},
  dot: {width: 15.3, height: 15.3, borderRadius: 3}
});
