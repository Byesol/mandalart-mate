import {useEffect, useRef} from 'react';
import type {ComponentRef} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {selectBoard, useBoards} from '../lib/boards.ts';
import * as M from '../lib/model.ts';
import {openBoardMenu} from '../sheets/board-menu';
import {openStart} from '../sheets/start';
import {Icon} from './icon';
import {T} from './kit';
import {color} from './theme';
import {toast} from './toast';

const select = (index: number) => selectBoard(index).then(() => true, () => { toast('만다라트를 바꾸지 못했어요.'); return false; });

export function BoardRail() {
  const {boards, active} = useBoards();
  const rail = useRef<ComponentRef<typeof ScrollView>>(null);
  const places = useRef(new Map<string, number>());
  const key = boards[active].key;
  // Keeps the chosen board in sight, also one that was just made at the far end
  const show = () => rail.current?.scrollTo({x: Math.max(0, (places.current.get(key) ?? 0) - 80), animated: true});
  useEffect(show, [key]);
  return (
    <View style={{flexDirection: 'row', gap: 8, marginHorizontal: -4}}>
      <Pressable accessibilityRole="button" accessibilityLabel="새 만다라트" style={styles.item} onPress={() => openStart()}>
        <View style={styles.ring}><View style={[styles.circle, {backgroundColor: color.accent}]}><Icon name="plus" size={21} stroke={2.4} color="#121212" /></View></View>
        <T size={12.2} w={700}>새 판</T>
      </Pressable>
      <ScrollView ref={rail} horizontal showsHorizontalScrollIndicator={false} style={{flex: 1}} contentContainerStyle={styles.rail}>
        {boards.map((board, index) => {
          const on = index === active;
          return (
            <Pressable key={board.key} onLayout={event => { places.current.set(board.key, event.nativeEvent.layout.x); if (on) show(); }}
              accessibilityRole="button" accessibilityState={{selected: on}} accessibilityHint={on ? '누르면 만다라트 메뉴를 열어요' : undefined}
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
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {gap: 8, paddingBottom: 10},
  item: {alignItems: 'center', gap: 4, minWidth: 62, maxWidth: 88},
  ring: {padding: 2, borderWidth: 2, borderColor: 'transparent', borderRadius: 30},
  hidden: {position: 'absolute', right: -1, bottom: -1, width: 19, height: 19, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#444'},
  circle: {width: 43, height: 43, borderRadius: 22, alignItems: 'center', justifyContent: 'center'}
});
