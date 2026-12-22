import {memo, useCallback, useRef} from 'react';
import {Animated, Image, PixelRatio, Platform, Pressable, StyleSheet, useWindowDimensions, View} from 'react-native';
import * as M from '../lib/model.ts';
import type {Board, Goal, Kind} from '../lib/model.ts';
import {Icon} from './icon';
import {T} from './kit';
import {color, fonts, gutter, maxWidth} from './theme';

export const useContentWidth = () => Math.min(useWindowDimensions().width, maxWidth) - gutter * 2;
const clamp = (min: number, value: number, max: number) => Math.min(max, Math.max(min, value));
// Only iOS can be told to keep Korean words whole. Elsewhere invisible word joiners do it; words wider than a cell still wrap.
const keepWords = (text: string) => (Platform.OS === 'ios' ? text : text.replace(/(\S)(?=\S)/gu, '$1\u2060'));
const nine = [0, 1, 2, 3, 4, 5, 6, 7, 8];

type CellProps = {id: string; goal: Goal; kind: Kind; name: string; background: string; width: number; height: number; readonly: boolean;
  onPress: (id: string) => void; onHold?: (id: string) => void};

const Cell = memo(function Cell({id, goal, kind, name, background, width, height, readonly, onPress, onHold}: CellProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const filled = M.filled(goal);
  const press = (toValue: number, duration: number) => Animated.timing(scale, {toValue, duration, useNativeDriver: true}).start();
  const fontSize = kind === 'action' ? clamp(7.7, width * 0.219, 12.8) : clamp(9, width * 0.27, 14.4);
  const core = kind === 'core';
  const box = {width, height, backgroundColor: core ? '#fbf9df' : filled ? background : readonly ? '#1d1d1d' : '#252525'};

  if (readonly && !filled) return <View style={[styles.cell, box]} />;
  const label = name + (filled ? ' · ' + M.goalTitle(goal) + (goal.photo ? ' · 사진 첨부' : '') + (goal.doneAt ? ' · 완료' : '') : ' 추가');
  const hint = readonly || !filled ? undefined : goal.doneAt ? '눌러서 완료 취소, 길게 눌러 수정' : '눌러서 완료, 길게 눌러 수정';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={() => onPress(id)}
      onLongPress={onHold && filled ? () => onHold(id) : undefined} delayLongPress={480}
      accessibilityActions={onHold && filled ? [{name: 'longpress', label: '수정'}] : undefined}
      onAccessibilityAction={event => { if (event.nativeEvent.actionName === 'longpress') onHold?.(id); }}
      onPressIn={() => press(0.9, onHold && filled ? 480 : 120)} onPressOut={() => press(1, 120)}>
      <Animated.View style={[styles.cell, box, {transform: [{scale}]}, Boolean(goal.doneAt) && !goal.photo && {paddingTop: 5}]}>
        {goal.photo ? <Image source={{uri: goal.photo}} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
        {!filled ? <Icon name="plus" size={13} color={core ? '#383e2a' : '#80807a'} /> : goal.text ? (
          <T allowFontScaling={false} numberOfLines={goal.photo ? 1 : kind === 'action' ? 4 : 3} tight={0.035} c={goal.photo ? '#25261b' : color.tileInk}
            style={[styles.text, {fontSize: goal.photo ? fontSize * 0.95 : fontSize, lineHeight: fontSize * (kind === 'action' ? 1.1 : 1.14),
              fontFamily: kind === 'action' ? fonts[600] : fonts[800]}, goal.photo ? styles.caption : null, goal.doneAt ? styles.done : null]}>
            {keepWords(goal.text)}
          </T>
        ) : null}
        {goal.doneAt ? <View style={styles.mark}><Icon name="check" size={9} color="#25291b" stroke={2.6} /></View> : null}
      </Animated.View>
    </Pressable>
  );
});

type GridProps = {board: Board; readonly?: boolean; onPress: (id: string) => void; onHold?: (id: string) => void};
export const Grid = memo(function Grid({board, readonly = false, onPress, onHold}: GridProps) {
  const total = useContentWidth();
  // Whole device pixels keep every gap the same width: panel (6 each side), 2 block gaps of 4, blocks with 1px lines.
  const width = PixelRatio.roundToNearestPixel(((total - 12 - 8) / 3 - 4) / 3 - 0.2);
  const height = PixelRatio.roundToNearestPixel(width * 1.08);
  const handlePress = useCallback((id: string) => onPress(id), [onPress]);
  return (
    <View style={styles.panel} accessibilityLabel="9×9 만다라트 목표판">
      {[0, 3, 6].map(row => (
        <View key={row} style={{flexDirection: 'row', gap: 4}}>
          {[0, 1, 2].map(column => {
            const block = row + column;
            return (
              <View key={block} style={[styles.block, {width: width * 3 + 4, height: height * 3 + 4, backgroundColor: M.palettes[block][2]}]}>
                {nine.map(position => {
                  const entry = M.boardCell(board, block, position);
                  const palette = M.palettes[block === 4 ? position : block];
                  return <Cell key={position} id={entry.id} goal={entry.goal} kind={entry.kind} readonly={readonly} width={width} height={height}
                    name={M.entryLabel(board, entry) + (entry.kind === 'action' ? ' 실행 목표' : '')}
                    background={palette[entry.kind === 'action' ? 1 : 0]} onPress={handlePress} onHold={onHold} />;
                })}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  panel: {alignItems: 'center', gap: 4, paddingVertical: 5, borderWidth: 1, borderColor: color.line, borderRadius: 15, backgroundColor: '#101010'},
  block: {flexDirection: 'row', flexWrap: 'wrap', gap: 1, padding: 1, borderRadius: 7},
  cell: {alignItems: 'center', justifyContent: 'center', paddingHorizontal: 1.5, borderRadius: 4, overflow: 'hidden'},
  text: {textAlign: 'center', width: '100%'},
  done: {textDecorationLine: 'line-through', textDecorationColor: '#00000066'},
  caption: {position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fffdf0e8', paddingHorizontal: 1},
  mark: {position: 'absolute', top: 1, right: 1, width: 11, height: 11, borderRadius: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: color.accent}
});
