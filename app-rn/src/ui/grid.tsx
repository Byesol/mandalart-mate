import {createContext, memo, useContext, useMemo, useRef, useState} from 'react';
import type {ReactNode} from 'react';
import {Animated, Image, PixelRatio, Platform, Pressable, StyleSheet, useWindowDimensions, View} from 'react-native';
import {Gesture, GestureDetector} from 'react-native-gesture-handler';
import Reanimated, {useAnimatedStyle, useSharedValue} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';
import {haptic} from '../lib/haptic.ts';
import * as M from '../lib/model.ts';
import type {Board, Goal, Kind} from '../lib/model.ts';
import {Icon} from './icon';
import {T} from './kit';
import {color, fonts, gutter, maxWidth, strike} from './theme';

export const useContentWidth = () => Math.min(useWindowDimensions().width, maxWidth) - gutter * 2;
const clamp = (min: number, value: number, max: number) => Math.min(max, Math.max(min, value));
// Only iOS can be told to keep Korean words whole. Elsewhere invisible word joiners do it; words wider than a cell still wrap.
export const keepWords = (text: string) => (Platform.OS === 'ios' ? text : text.replace(/(\S)(?=\S)/gu, '$1\u2060'));
const holdTime = 360;
// Set while the board is drawn for a picture: called for every photo that is ready to be captured.
export const PhotoReady = createContext<(() => void) | undefined>(undefined);

type FaceProps = {goal: Goal; kind: Kind; background: string; width: number; height: number; readonly?: boolean; hidden?: boolean};
function Face({goal, kind, background, width, height, readonly, hidden}: FaceProps) {
  const photoReady = useContext(PhotoReady);
  const filled = M.filled(goal);
  const core = kind === 'core';
  const long = /\S{4}/.test(goal.text); // a word of four letters has to fit on one line
  const fontSize = kind === 'action' ? clamp(7.7, width * 0.219, 12.8) : clamp(long ? 8 : 9, width * (long ? 0.24 : 0.27), 14.4);
  return (
    <View style={[styles.cell, {width, height, backgroundColor: core || filled ? background : readonly ? '#1d1d1d' : '#252525'}, Boolean(goal.doneAt) && !goal.photo && {paddingTop: 5}]}>
      {goal.photo ? <Image source={{uri: goal.photo}} style={StyleSheet.absoluteFill} resizeMode="cover" fadeDuration={photoReady ? 0 : undefined} onLoadEnd={photoReady} /> : null}
      {!filled ? <Icon name="plus" size={13} color={core ? '#383e2a' : '#80807a'} /> : goal.text ? (
        <T allowFontScaling={false} numberOfLines={goal.photo ? 1 : kind === 'action' ? 4 : 3} tight={0.035} c={goal.photo ? '#25261b' : color.tileInk}
          style={[styles.text, {fontSize: goal.photo ? fontSize * 0.95 : fontSize, lineHeight: fontSize * (kind === 'action' ? 1.1 : 1.14),
            fontFamily: kind === 'action' ? fonts[600] : fonts[800]}, goal.photo ? styles.caption : null, goal.doneAt ? styles.done : null]}>
          {keepWords(goal.text)}
        </T>
      ) : null}
      {hidden && filled ? <View style={[styles.mark, styles.hidden]}><Icon name="eyeOff" size={8} color="#fff" stroke={2.4} /></View> : null}
      {goal.doneAt ? <View style={[styles.mark, {right: 1}]}><Icon name="check" size={9} color="#25291b" stroke={2.6} /></View> : null}
    </View>
  );
}

// While a goal is being moved: `source` is that goal, `target` the cell it would go to, `off` a cell it cannot go to.
type Tone = 'source' | 'target' | 'off' | null;
type CellProps = FaceProps & {id: string; name: string; tone: Tone; movable: boolean; onPress: (id: string) => void};
const Cell = memo(function Cell({id, name, tone, movable, onPress, ...face}: CellProps) {
  const {goal, width, height, readonly} = face;
  const picture = Boolean(useContext(PhotoReady));
  const scale = useRef(new Animated.Value(1)).current;
  const filled = M.filled(goal);
  const press = (toValue: number, duration: number) => Animated.timing(scale, {toValue, duration, useNativeDriver: true}).start();
  if (readonly && !filled) return <View style={[styles.cell, {width, height, backgroundColor: picture ? '#252525' : '#1d1d1d'}]} />;
  const label = name + (filled ? ' · ' + M.goalTitle(goal) + (goal.photo ? ' · 사진 첨부' : '') + (goal.doneAt ? ' · 완료' : '') + (face.hidden ? ' · 메이트에게 숨김' : '') : ' 추가');
  const hint = readonly || !filled ? undefined : '눌러서 메뉴 열기' + (movable ? ', 길게 눌러 끌면 위치 바꾸기' : '');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} disabled={tone === 'off' || tone === 'source'} onPress={() => onPress(id)}
      onPressIn={() => press(0.9, movable ? holdTime : 120)} onPressOut={() => press(1, 120)}>
      <Animated.View style={{transform: [{scale}], opacity: tone === 'source' ? 0.35 : tone === 'off' ? 0.3 : 1}}>
        <Face {...face} />
        {tone === 'target' ? <View style={styles.target} /> : null}
      </Animated.View>
    </Pressable>
  );
});

type GridProps = {board: Board; readonly?: boolean; width?: number; onPress: (id: string) => void;
  source?: string; // the goal being moved, when choosing its new place by tapping
  onMove?: (from: string, to: string) => void; onDragging?: (dragging: boolean) => void};
export const Grid = memo(function Grid({board, readonly = false, width: given, onPress, source, onMove, onDragging}: GridProps) {
  const content = useContentWidth();
  const total = given ?? content;
  const {lines} = board.settings;
  const plain = M.isPlain(board);
  const gap = lines ? 12 : 4;
  // Whole device pixels keep every gap the same width: panel (6 each side), 2 block gaps, blocks with 1px lines.
  const width = PixelRatio.roundToNearestPixel(((total - 12 - gap * 2) / 3 - 4) / 3 - 0.2);
  const height = PixelRatio.roundToNearestPixel(width * 1.08);
  const palettes = M.colorsOf(board);
  const [drag, setDrag] = useState<{from: string; cell: number; to: string | null} | null>(null);
  const current = useRef(drag);
  const busy = useRef(false); // the finger that dropped a goal must not also press the cell below it
  const latest = useRef({board, onPress, onMove, onDragging});
  latest.current = {board, onPress, onMove, onDragging};

  const actions = useMemo(() => {
    const update = (next: typeof drag) => { current.current = next; setDrag(next); };
    const idAt = (cell: number) => M.cellId(Math.floor(cell / 9), cell % 9);
    return {
      press(id: string) { if (!busy.current) latest.current.onPress(id); },
      start(cell: number) {
        const id = cell < 0 ? 'core' : idAt(cell);
        if (id === 'core' || !M.filled(M.locate(latest.current.board, id)!.goal)) return;
        busy.current = true;
        haptic('medium');
        update({from: id, cell, to: null});
        latest.current.onDragging?.(true);
      },
      over(cell: number) {
        const now = current.current;
        if (!now) return;
        const id = cell < 0 ? null : idAt(cell);
        const to = id && M.canSwap(now.from, id) ? id : null;
        if (to === now.to) return;
        if (to) haptic('light');
        update({...now, to});
      },
      end(dropped: boolean) {
        const now = current.current;
        if (!now) return;
        update(null);
        latest.current.onDragging?.(false);
        setTimeout(() => { busy.current = false; }, 60);
        if (dropped && now.to) latest.current.onMove?.(now.from, now.to);
      }
    };
  }, []);

  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const last = useSharedValue(-1);
  const gesture = useMemo(() => {
    const blockWidth = width * 3 + 4;
    const blockHeight = height * 3 + 4;
    const left = (total - blockWidth * 3 - gap * 2) / 2;
    // Index 0-80 (block * 9 + position) of the cell under the finger, or -1 outside the board.
    const cellAt = (px: number, py: number) => {
      'worklet';
      const [bx, by] = [px - left, py - 6];
      const [column, row] = [Math.floor(bx / (blockWidth + gap)), Math.floor(by / (blockHeight + gap))];
      if (column < 0 || column > 2 || row < 0 || row > 2) return -1;
      const across = Math.min(2, Math.max(0, Math.floor((bx - column * (blockWidth + gap) - 1) / (width + 1))));
      const down = Math.min(2, Math.max(0, Math.floor((by - row * (blockHeight + gap) - 1) / (height + 1))));
      return (row * 3 + column) * 9 + down * 3 + across;
    };
    return Gesture.Pan().activateAfterLongPress(holdTime).enabled(Boolean(onMove)).maxPointers(1)
      .onStart(event => {
        x.value = event.x;
        y.value = event.y;
        last.value = cellAt(event.x, event.y);
        scheduleOnRN(actions.start, last.value);
      })
      .onUpdate(event => {
        x.value = event.x;
        y.value = event.y;
        const cell = cellAt(event.x, event.y);
        if (cell === last.value) return;
        last.value = cell;
        scheduleOnRN(actions.over, cell);
      })
      .onFinalize((_event, success) => { scheduleOnRN(actions.end, success); });
  }, [width, height, total, gap, Boolean(onMove)]);
  const ghostStyle = useAnimatedStyle(() => ({transform: [{translateX: x.value - width / 2}, {translateY: y.value - height * 0.8}, {scale: 1.3}]}));

  const from = drag?.from ?? source;
  const toneOf = (id: string): Tone => (!from ? null : id === from ? 'source' : drag?.to === id ? 'target' : M.canSwap(from, id) ? null : 'off');
  const face = (block: number, position: number) => {
    const entry = M.boardCell(board, block, position);
    return {entry, goal: plain && entry.goal.doneAt ? {...entry.goal, doneAt: null} : entry.goal, kind: entry.kind, width, height, background: palettes[block === 4 ? position : block][entry.kind === 'action' ? 1 : 0]};
  };
  const ghost = drag ? face(Math.floor(drag.cell / 9), drag.cell % 9) : null;
  const wrap = (node: ReactNode) => (onMove ? <GestureDetector gesture={gesture}>{node as any}</GestureDetector> : node);
  return wrap(
    <View style={[styles.panel, {gap}]} accessibilityLabel="9×9 만다라트">
      {[0, 3, 6].map(row => (
        <View key={row} style={{flexDirection: 'row', gap}}>
          {[0, 1, 2].map(column => {
            const block = row + column;
            return (
              <View key={block} style={[styles.block, {width: width * 3 + 4, height: height * 3 + 4, backgroundColor: palettes[block][2]}]}>
                {[0, 3, 6].map(first => (
                  <View key={first} style={styles.row}>
                    {[first, first + 1, first + 2].map(position => {
                      const {entry, ...rest} = face(block, position);
                      return <Cell key={position} id={entry.id} {...rest} readonly={readonly} tone={toneOf(entry.id)} onPress={actions.press}
                        movable={Boolean(onMove) && entry.kind !== 'core' && M.filled(entry.goal)} hidden={!readonly && board.settings.hiddenGoals.includes(entry.id)}
                        name={M.entryLabel(board, entry) + (entry.kind === 'action' ? ' ' + M.wordsOf(board).action : '')} />;
                    })}
                  </View>
                ))}
              </View>
            );
          })}
        </View>
      ))}
      {lines && M.groups.map(block => {
        // A short coloured line from the centre block to each block around it
        const [across, down] = [block % 3 - 1, Math.floor(block / 3) - 1];
        const length = (across && down ? gap * 1.42 : gap) + 6;
        return <View key={block} pointerEvents="none" style={{position: 'absolute', height: 4, borderRadius: 2, width: length, backgroundColor: palettes[block][0],
          left: total / 2 - 1 - length / 2 + across * (width * 3 + 4 + gap) / 2, top: 5 + (height * 3 + 4) * 1.5 + gap - 2 + down * (height * 3 + 4 + gap) / 2,
          transform: [{rotate: across && down ? (across === down ? '45deg' : '-45deg') : across ? '0deg' : '90deg'}]}} />;
      })}
      {ghost ? (
        <Reanimated.View pointerEvents="none" style={[styles.ghost, ghostStyle]}>
          <Face goal={ghost.goal} kind={ghost.kind} background={ghost.background} width={width} height={height} />
        </Reanimated.View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  panel: {alignItems: 'center', paddingVertical: 5, borderWidth: 1, borderColor: color.line, borderRadius: 15, backgroundColor: '#101010'},
  // Three fixed rows, not flexWrap: the cells fill the block exactly, so on some screens a rounding error pushed every third cell to the next line.
  block: {gap: 1, padding: 1, borderRadius: 7},
  row: {flexDirection: 'row', gap: 1},
  cell: {alignItems: 'center', justifyContent: 'center', paddingHorizontal: 1.5, borderRadius: 4, overflow: 'hidden'},
  text: {textAlign: 'center', width: '100%'},
  done: strike('#00000066'),
  caption: {width: 'auto', position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fffdf0e8', paddingHorizontal: 1},
  mark: {position: 'absolute', top: 1, width: 11, height: 11, borderRadius: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: color.accent},
  hidden: {left: 1, backgroundColor: '#3a3a3a'},
  target: {...StyleSheet.absoluteFill, borderWidth: 2.5, borderColor: '#fff', borderRadius: 4, backgroundColor: '#ffffff40'},
  ghost: {position: 'absolute', top: 0, left: 0, borderRadius: 5, elevation: 12, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 8, shadowOffset: {width: 0, height: 4}}
});
