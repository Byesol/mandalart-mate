// The first launch: what a mandalart is, shown step by step on one well-known example. Also opened from the settings.
import {useEffect, useState} from 'react';
import {AccessibilityInfo, BackHandler, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {famous} from '../lib/examples.ts';
import * as M from '../lib/model.ts';
import {createStore, useStore} from '../lib/store.ts';
import {Grid, keepWords} from '../ui/grid';
import {Button, T, TextLink, Title} from '../ui/kit';
import {color, fonts, gutter, maxWidth} from '../ui/theme';

const store = createStore<{open: boolean; onDone?: () => void}>({open: false});
// `onDone` is given on the first launch, where making a board comes next.
export const openIntro = (onDone?: () => void) => store.set({open: true, onDone});

const started = {...famous, settings: {...famous.settings, plain: false}, goals: famous.goals.map((group, index) => ({...group,
  actions: group.actions.map((goal, position) => ((index * 3 + position * 5) % 7 < 2 ? {...goal, doneAt: '2026-01-01T00:00:00.000Z'} : goal))}))};
const area = 6; // the block shown up close: luck
const steps = [
  {title: '만다라트가 뭐예요?', copy: '큰 목표를 작은 할 일로 나누는 한 장짜리 계획표예요. 야구 선수 오타니 쇼헤이가 고등학생 때 쓴 것으로 유명해요.', board: famous},
  {title: '가운데에 목표 하나', copy: '오타니의 목표는 "8구단 드래프트 1순위"였어요.', block: 4, only: true},
  {title: '둘레에 필요한 것 8가지', copy: '목표를 이루려면 무엇이 필요한지 적어요.', block: 4},
  {title: '하나마다 할 일 8개', copy: '오타니는 운까지도 할 일로 나눴어요. 작을수록 바로 할 수 있어요.', block: M.groups[area]},
  {title: '이제 하나씩 해내요', copy: '한 일은 칸을 눌러 완료해요. 다 못 채워도 괜찮아요. 가운데 한 칸부터 시작해요.', board: started}
];
const noop = () => {};

export function IntroHost() {
  const {open, onDone} = useStore(store);
  return open ? <Intro onDone={onDone} /> : null;
}

function Intro({onDone}: {onDone?: () => void}) {
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const [size, setSize] = useState({width: 0, height: 0});
  const step = steps[index];
  const last = index === steps.length - 1;
  const finish = () => { store.set({open: false, onDone: undefined}); onDone?.(); };
  useEffect(() => { AccessibilityInfo.announceForAccessibility(step.title + '. ' + step.copy); }, [index]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => { if (index) setIndex(index - 1); else finish(); return true; });
    return () => back.remove();
  }, [index]);
  const width = Math.floor(Math.min(size.width, size.height / 1.09));
  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, styles.page, {paddingTop: insets.top + 8, paddingBottom: insets.bottom + 14}]}>
      <View style={styles.inner}>
        <View style={styles.top}>
          <View accessible accessibilityLabel={`${steps.length}단계 중 ${index + 1}단계`} style={{flexDirection: 'row', gap: 6}}>
            {steps.map((item, at) => <View key={item.title} style={[styles.dot, at === index && {width: 22, backgroundColor: color.accent}]} />)}
          </View>
          {last ? null : <TextLink label="건너뛰기" onPress={finish} />}
        </View>
        <Title size={27} style={{lineHeight: 35}}>{step.title}</Title>
        <T size={16} c={color.muted} style={{lineHeight: 24, minHeight: 72, marginTop: 8}}>{keepWords(step.copy)}</T>
        <View style={styles.picture} pointerEvents="none" accessible accessibilityLabel="오타니 쇼헤이의 만다라트 예시 그림" onLayout={event => setSize(event.nativeEvent.layout)}>
          {width > 0 ? <View style={{width}}>{step.board ? <Grid readonly board={step.board} width={width} onPress={noop} /> :
            <Block block={step.block!} only={step.only} width={width} />}</View> : null}
        </View>
        <View style={{flexDirection: 'row', gap: 8}}>
          {index ? <Button label="이전" onPress={() => setIndex(index - 1)} style={{minHeight: 54, minWidth: 84}} /> : null}
          <Button kind="primary" label={!last ? '다음' : onDone ? '내 만다라트 만들기' : '닫기'} onPress={() => (last ? finish() : setIndex(index + 1))} style={{flex: 1, minHeight: 54}} />
        </View>
      </View>
    </View>
  );
}

// One block of nine cells, large enough to read; `only` leaves everything but its middle empty.
function Block({block, only, width}: {block: number; only?: boolean; width: number}) {
  const palettes = M.colorsOf(famous);
  const cell = Math.floor((width - 28) / 3);
  return (
    <View style={styles.block}>
      {[0, 3, 6].map(first => (
        <View key={first} style={{flexDirection: 'row', gap: 6}}>
          {[first, first + 1, first + 2].map(position => {
            const {goal, kind} = M.boardCell(famous, block, position);
            const strong = kind !== 'action';
            const shown = !only || position === 4;
            return (
              <View key={position} style={[styles.cell, {width: cell, height: cell, backgroundColor: shown ? palettes[block === 4 ? position : block][strong ? 0 : 1] : '#252525'}]}>
                {shown ? <T allowFontScaling={false} numberOfLines={4} c={color.tileInk} style={{textAlign: 'center', fontFamily: fonts[strong ? 800 : 600], fontSize: cell * (strong ? 0.17 : 0.15), lineHeight: cell * 0.21}}>
                  {keepWords(goal.text)}
                </T> : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {backgroundColor: color.bg, alignItems: 'center'},
  inner: {flex: 1, width: '100%', maxWidth, paddingHorizontal: gutter + 4},
  top: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, marginBottom: 14},
  dot: {width: 7, height: 7, borderRadius: 4, backgroundColor: '#3a3a3a'},
  picture: {flex: 1, alignItems: 'center', justifyContent: 'center', marginVertical: 14},
  block: {gap: 6, padding: 7, borderWidth: 1, borderColor: color.line, borderRadius: 20, backgroundColor: '#101010', alignItems: 'center'},
  cell: {alignItems: 'center', justifyContent: 'center', borderRadius: 13, paddingHorizontal: 5}
});
