import {Image, Pressable, StyleSheet, View} from 'react-native';
import {useRouter} from 'expo-router';
import {useBoards} from '../../../lib/boards.ts';
import * as M from '../../../lib/model.ts';
import type {Goal} from '../../../lib/model.ts';
import {toggleGoal} from '../../../lib/toggle.ts';
import {openCell} from '../../../sheets/cell-menu';
import {openEditor} from '../../../sheets/goal-editor';
import {BoardRail} from '../../../ui/board-rail';
import {Icon} from '../../../ui/icon';
import {Progress, T, TextLink, Title} from '../../../ui/kit';
import {Screen} from '../../../ui/screen';
import {color, strike} from '../../../ui/theme';

export default function Areas() {
  const router = useRouter();
  const {boards, active} = useBoards();
  const board = boards[active];
  const {total, done, percent, completed} = M.progress(board);
  const plain = M.isPlain(board);
  const colors = M.colorsOf(board);
  const sections = board.goals.map((group, index) => ({
    index, tile: colors[group.block][0], label: M.groupLabel(board, index), slot: M.nextGroupSlot(board, index), named: M.filled(group.main),
    actions: group.actions.map((goal, position) => ({goal, id: index + ':' + position})).filter(item => M.filled(item.goal))
  }));
  const used = sections.filter(item => item.named || item.actions.length);
  const empty = sections.filter(item => !item.named && !item.actions.length);
  return (
    <Screen>
      <BoardRail />
      <T size={12.8} w={700} c={color.muted}>목표 영역</T>
      <View style={{flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBottom: 10}}>
        <Title style={{flexShrink: 1}}>{M.boardName(board, active)}</Title>
        {!plain && <TextLink label={'완료 기록' + (completed.length ? ' ' + completed.length : '')} icon="chevron" onPress={() => router.push('/areas/completed')} />}
      </View>
      {!plain && <Progress percent={percent} />}
      <T size={12.8} c={color.muted} style={{marginTop: 7, marginBottom: 20}}>
        {plain ? '내용을 누르면 고칠 수 있어요' : M.isLog(board) ? `64칸 중 ${done}칸 완료` : total ? `실행 목표 ${total}개 중 ${done}개 완료 · 동그라미를 누르면 완료` : '영역을 정하고 실행 목표를 추가해 보세요'}
      </T>
      {!M.filled(board.core) && (
        <Pressable accessibilityRole="button" onPress={() => openEditor('core')} style={[styles.add, styles.core]}>
          <Icon name="target" size={17} /><T size={14.7} w={700}>{M.wordsOf(board).core} 정하기</T>
        </Pressable>
      )}
      {used.map(({index, tile, label, slot, actions}) => (
        <View key={index} style={{marginBottom: 18}}>
          <Pressable accessibilityRole="button" onPress={() => openCell(index + ':main')} style={({pressed}) => [styles.areaTitle, pressed && {opacity: 0.6}]}>
            <View style={[styles.halo, {backgroundColor: tile + '40'}]}><View style={[styles.dot, {backgroundColor: tile}]} /></View>
            <T size={16.8} w={800} style={{flex: 1}}>{label}</T>
            {actions.length && !plain ? <T size={13} w={700} c={color.muted}>{actions.filter(item => item.goal.doneAt).length} / {actions.length}</T> : null}
          </Pressable>
          <View style={styles.list}>
            {actions.map(({goal, id}, position) => <Row key={id} plain={plain} goal={goal} id={id} boardKey={board.key} tile={tile} first={!position} />)}
            {slot && (
              <Pressable accessibilityRole="button" onPress={() => openEditor(slot)} style={[styles.add, actions.length > 0 && styles.divided]}>
                <Icon name="plus" size={17} color={color.muted} />
                <T size={14.7} w={700} c={color.muted}>{slot.endsWith(':main') ? (plain ? '갈래 이름 정하기' : '영역 이름 정하기') : M.wordsOf(board).action + ' 추가'}</T>
              </Pressable>
            )}
          </View>
        </View>
      ))}
      {empty.length > 0 && <>
        <T size={13.4} w={700} c={color.muted} accessibilityRole="header" style={{marginTop: 6, marginBottom: 8}}>비어 있는 영역</T>
        <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 8}}>
          {empty.map(({index, tile, label}) => (
            <Pressable key={index} accessibilityRole="button" accessibilityLabel={label + ' 이름 정하기'} hitSlop={3} onPress={() => openEditor(index + ':main')} style={styles.chip}>
              <View style={[styles.dot, {width: 9, height: 9, backgroundColor: tile}]} />
              <Icon name="plus" size={14} color={color.muted} /><T size={13.8} w={700} c={color.muted}>{label}</T>
            </Pressable>
          ))}
        </View>
      </>}
    </Screen>
  );
}

function Row({goal, id, boardKey, tile, first, plain}: {plain: boolean; goal: Goal; id: string; boardKey: string; tile: string; first: boolean}) {
  const done = Boolean(goal.doneAt) && !plain;
  const title = M.goalTitle(goal);
  return (
    <View style={[{flexDirection: 'row', alignItems: 'center'}, !first && styles.divided]}>
      {plain ? <View style={{width: 15}} /> : <Pressable accessibilityRole="checkbox" accessibilityState={{checked: done}} accessibilityLabel={title + ' 완료'} onPress={() => toggleGoal(boardKey, id)}
        style={({pressed}) => [styles.toggle, pressed && {opacity: 0.55}]}>
        <View style={[styles.check, {borderColor: tile}, done && {backgroundColor: tile}]}>{done && <Icon name="check" size={15} color="#1b1d16" stroke={2.6} />}</View>
      </Pressable>}
      <Pressable accessibilityRole="button" accessibilityHint="눌러서 메뉴 열기" onPress={() => openCell(id)} style={({pressed}) => [styles.row, pressed && {opacity: 0.55}]}>
        <View style={{flex: 1, gap: 1}}>
          <T size={15.5} w={600} c={done ? color.muted : color.ink} style={[{lineHeight: 22}, done && strike('#ffffff55')]}>{title}</T>
          {done ? <T size={12} w={700} c={color.accent}>{M.shortDate(goal.doneAt!)} 완료</T> : null}
        </View>
      </Pressable>
      {goal.photo ? (
        <Pressable accessibilityRole="button" accessibilityLabel={title + ' 사진'} hitSlop={5} onPress={() => openCell(id)} style={{marginRight: 10}}>
          <Image source={{uri: goal.photo}} style={{width: 38, height: 38, borderRadius: 8}} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  areaTitle: {flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingRight: 2},
  halo: {width: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center'},
  dot: {width: 11, height: 11, borderRadius: 6},
  list: {borderWidth: 1, borderColor: color.line, borderRadius: 13, backgroundColor: color.surface, overflow: 'hidden'},
  divided: {borderTopWidth: 1, borderTopColor: color.hairline},
  row: {flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 53, paddingRight: 10, paddingVertical: 6},
  toggle: {alignSelf: 'stretch', justifyContent: 'center', paddingLeft: 13, paddingRight: 13},
  check: {width: 24, height: 24, borderRadius: 12, borderWidth: 2, backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center'},
  add: {flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 50, paddingHorizontal: 17},
  core: {borderWidth: 1, borderStyle: 'dashed', borderColor: '#555', borderRadius: 13, marginBottom: 18},
  chip: {flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: '#464646', borderRadius: 999}
});
