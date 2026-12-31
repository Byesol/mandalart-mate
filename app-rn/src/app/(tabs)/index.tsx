import {useCallback, useState} from 'react';
import {Pressable, View} from 'react-native';
import {useBoard} from '../../lib/boards.ts';
import * as M from '../../lib/model.ts';
import {openBoardMenu, openThemes} from '../../sheets/board-menu';
import {moveGoal, openCell} from '../../sheets/cell-menu';
import {openEditor} from '../../sheets/goal-editor';
import {openImages} from '../../sheets/images';
import {BoardRail} from '../../ui/board-rail';
import {Grid} from '../../ui/grid';
import {Icon} from '../../ui/icon';
import {Button, Progress, T, Title} from '../../ui/kit';
import {Screen} from '../../ui/screen';
import {color} from '../../ui/theme';

export default function Home() {
  const board = useBoard();
  const {total, done, percent} = M.progress(board);
  const plain = M.isPlain(board);
  const log = M.isLog(board);
  const named = M.filled(board.core);
  const [dragging, setDragging] = useState(false);
  const move = useCallback((from: string, to: string) => { void moveGoal(board.key, from, to); }, [board.key]);
  return (
    <Screen scrollEnabled={!dragging}>
      <BoardRail />
      <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10}}>
        <Pressable accessibilityRole="button" accessibilityHint={named ? '만다라트 메뉴를 열어요' : '중심 목표를 정해요'} onPress={() => (named ? openBoardMenu() : openEditor('core'))}
          style={{flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1, minHeight: 46}}>
          <Title size={23} c={named ? color.ink : color.muted} numberOfLines={2} style={{flexShrink: 1, lineHeight: 28}}>
            {named ? M.goalTitle(board.core) : log ? '기록 이름을 적어 주세요' : plain ? '가운데 주제를 적어 주세요' : '중심 목표를 정해 주세요'}
          </Title>
          <Icon name={named ? 'edit' : 'plus'} size={17} color={named ? color.muted : color.accent} />
        </Pressable>
        {!plain && <View style={{alignItems: 'flex-end', gap: 4}}>
          <T size={17.6} w={800} c={color.accent}>{percent}%</T>
          <View style={{width: 67}}><Progress percent={percent} height={4} /></View>
          <T size={11.5} c={color.muted}>{log ? `64칸 중 ${done}칸 완료` : total ? `실행 목표 ${total}개 중 ${done}개 완료` : '실행 목표를 채워 보세요'}</T>
        </View>}
      </View>
      <Grid board={board} onPress={openCell} onMove={move} onDragging={setDragging} />
      <T size={13} c={color.muted} style={{marginTop: 9, marginHorizontal: 3}}>
        {log && !done ? '빈 칸을 누르면 한 번 한 것으로 기록돼요.' : M.populatedGoals(board).length ? <>칸을 누르면 메뉴, <T size={13} w={700}>꾹 눌러 끌면 위치</T>를 바꿀 수 있어요.</> : `빈 칸을 눌러 ${plain ? '가운데 주제' : '가운데 중심 목표'}부터 채워 보세요.`}
      </T>
      <View style={{flexDirection: 'row', gap: 8, marginTop: 12}}>
        <Button icon="palette" label="꾸미기" onPress={() => openThemes()} style={{flex: 1}} />
        <Button icon="download" label="이미지 저장" onPress={openImages} style={{flex: 1}} />
      </View>
    </Screen>
  );
}
