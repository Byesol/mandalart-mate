import {Image, Pressable, StyleSheet, View} from 'react-native';
import {useBoards} from '../../../lib/boards.ts';
import * as M from '../../../lib/model.ts';
import type {Entry} from '../../../lib/model.ts';
import {openCell} from '../../../sheets/cell-menu';
import {BackButton} from '../../../ui/back-button';
import {Icon} from '../../../ui/icon';
import {Note, Panel, T, Title} from '../../../ui/kit';
import {Screen} from '../../../ui/screen';
import {color} from '../../../ui/theme';

export default function Completed() {
  const {boards, active} = useBoards();
  const board = boards[active];
  const {completed} = M.progress(board);
  const days = new Map<string, Entry[]>();
  for (const entry of completed) {
    const day = M.longDate(entry.goal.doneAt!);
    days.set(day, [...(days.get(day) ?? []), entry]);
  }
  return (
    <Screen>
      <BackButton label="목표 영역" to="/areas" />
      <Title style={{marginBottom: 3}}>완료 기록</Title>
      <T size={13.8} c={color.muted} style={{marginBottom: 16}}>{M.boardName(board, active)} · {completed.length}개 완료</T>
      {!completed.length && <Panel><Note>아직 완료한 목표가 없어요.</Note></Panel>}
      {[...days].map(([day, entries]) => (
        <View key={day} style={{marginBottom: 15}}>
          <T size={13.8} w={700} c={color.muted} accessibilityRole="header" style={{marginBottom: 7}}>{day}</T>
          <View style={styles.list}>
            {entries.map((entry, index) => (
              <Pressable key={entry.id} accessibilityRole="button" onPress={() => openCell(entry.id)} style={({pressed}) => [styles.row, index > 0 && styles.divided, pressed && {opacity: 0.6}]}>
                <View style={[styles.check, {backgroundColor: M.colorsOf(board)[M.tintOf(entry)][3]}]}><Icon name="check" size={15} color="#130f14" stroke={2.4} /></View>
                <View style={{flex: 1, gap: 2}}>
                  <T size={15.5} w={600}>{M.goalTitle(entry.goal)}</T>
                  <T size={12.8} c={color.muted}>{M.entryLabel(board, entry)}</T>
                </View>
                {entry.goal.photo ? <Image source={{uri: entry.goal.photo}} style={{width: 40, height: 40, borderRadius: 8}} accessibilityLabel="완료 인증 사진" /> : null}
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {borderWidth: 1, borderColor: color.line, borderRadius: 13, backgroundColor: color.surface, overflow: 'hidden'},
  row: {flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 60, paddingHorizontal: 12, paddingVertical: 8},
  divided: {borderTopWidth: 1, borderTopColor: color.hairline},
  check: {width: 22, height: 22, borderRadius: 7, alignItems: 'center', justifyContent: 'center'}
});
