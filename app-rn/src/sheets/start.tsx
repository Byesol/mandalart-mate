// Choosing how a new board starts. One example at a time, large enough to read.
import {useRef, useState} from 'react';
import type {ComponentRef} from 'react';
import {Image, ScrollView, useWindowDimensions, View} from 'react-native';
import {addBoard, getBoards, maxBoards, replaceEmptyBoard} from '../lib/boards.ts';
import {examples, startBoard} from '../lib/examples.ts';
import {Grid} from '../ui/grid';
import {Button, Pills, T} from '../ui/kit';
import {Sheet, sheet} from '../ui/sheet';
import {color} from '../ui/theme';
import {toast} from '../ui/toast';
import {openEditor} from './goal-editor';

const logPicture = require('../../assets/example-log.jpg');
const noop = () => {};
// On the very first launch the board that is already there is empty and gets used.
export function openStart(first = false) {
  if (!first && getBoards().boards.length >= maxBoards) return toast(`만다라트는 ${maxBoards}개까지 만들 수 있어요.`);
  sheet.open(<StartSheet first={first} />);
}

function StartSheet({first}: {first: boolean}) {
  const window = useWindowDimensions();
  const page = Math.min(window.width, 500) - 34;
  // On short phones the whole board still fits above the button
  const width = Math.min(page, (window.height - 330) / 1.08);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const pages = useRef<ComponentRef<typeof ScrollView>>(null);
  const {start, copy} = examples[index];

  async function begin() {
    setBusy(true);
    try {
      await (first ? replaceEmptyBoard(key => startBoard(start, key)) : addBoard(key => startBoard(start, key)));
      openEditor('core');
    } catch {
      toast('새 만다라트를 만들지 못했어요.');
      setBusy(false);
    }
  }
  return (
    <Sheet title="어떤 판으로 시작할까요?" footer={<Button kind="primary" label="이 판으로 시작" disabled={busy} onPress={begin} style={{flex: 1, minHeight: 52}} />}>
      <View style={{flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 10}}>
        <Pills items={examples.map(item => ({key: item.start, title: item.tab}))} selected={start} onSelect={key => {
          const next = examples.findIndex(item => item.start === key);
          setIndex(next);
          pages.current?.scrollTo({x: next * page, animated: true});
        }} />
      </View>
      <T size={14.5} c={color.muted} style={{marginBottom: 10}}>{copy}</T>
      <ScrollView ref={pages} horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{width: page}}
        onMomentumScrollEnd={event => setIndex(Math.min(2, Math.max(0, Math.round(event.nativeEvent.contentOffset.x / page))))}>
        {examples.map(item => (
          <View key={item.start} accessible accessibilityLabel={item.tab + ' 예시 그림'} pointerEvents="none" style={{width: page, alignItems: 'center'}}>
            <View style={{width}}>{item.board ? <Grid readonly board={item.board} width={width} onPress={noop} /> :
              <Image source={logPicture} style={{width, height: width * 1136 / 1065, borderRadius: 13}} />}</View>
          </View>
        ))}
      </ScrollView>
    </Sheet>
  );
}
