import {useCallback} from 'react';
import {Pressable, View} from 'react-native';
import {useBoard} from '../../lib/boards.ts';
import {haptic} from '../../lib/haptic.ts';
import * as M from '../../lib/model.ts';
import {toggleGoal} from '../../lib/toggle.ts';
import {openEditor} from '../../sheets/goal-editor';
import {BoardRail} from '../../ui/board-rail';
import {Grid} from '../../ui/grid';
import {Icon} from '../../ui/icon';
import {Progress, T, Title} from '../../ui/kit';
import {Screen} from '../../ui/screen';
import {color} from '../../ui/theme';

export default function Home() {
  const board = useBoard();
  const {total, done, percent} = M.progress(board);
  const named = M.filled(board.core);
  const press = useCallback((id: string) => {
    if (M.filled(M.locate(board, id)!.goal)) void toggleGoal(board.key, id);
    else openEditor(id);
  }, [board]);
  const hold = useCallback((id: string) => {
    haptic('medium');
    openEditor(id);
  }, []);
  return (
    <Screen>
      <BoardRail />
      <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10}}>
        <Pressable accessibilityRole="button" accessibilityHint="중심 목표를 편집해요" onPress={() => openEditor('core')}
          style={{flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1, minHeight: 46}}>
          <Title size={23} c={named ? color.ink : color.muted} numberOfLines={2} style={{flexShrink: 1, lineHeight: 28}}>
            {named ? M.goalTitle(board.core) : '중심 목표를 정해 주세요'}
          </Title>
          <Icon name={named ? 'edit' : 'plus'} size={17} color={named ? color.muted : color.accent} />
        </Pressable>
        <View style={{alignItems: 'flex-end', gap: 4}}>
          <T size={17.6} w={800} c={color.accent}>{percent}%</T>
          <View style={{width: 67}}><Progress percent={percent} height={4} /></View>
          <T size={11.5} c={color.muted}>{total ? `실행 목표 ${total}개 중 ${done}개 완료` : '실행 목표를 채워 보세요'}</T>
        </View>
      </View>
      <Grid board={board} onPress={press} onHold={hold} />
      <T size={13} c={color.muted} style={{marginTop: 9, marginHorizontal: 3}}>
        {M.populatedGoals(board).length ? <>칸을 누르면 완료 체크, <T size={13} w={700}>길게 누르면 수정</T>할 수 있어요.</> : '빈 칸을 눌러 가운데 중심 목표부터 채워 보세요.'}
      </T>
    </Screen>
  );
}
