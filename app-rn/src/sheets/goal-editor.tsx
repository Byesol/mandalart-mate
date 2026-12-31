import {useState} from 'react';
import {Image, StyleSheet, TextInput, View} from 'react-native';
import {getBoards, saveGoal} from '../lib/boards.ts';
import * as M from '../lib/model.ts';
import type {Board, Entry} from '../lib/model.ts';
import {choosePhoto} from '../lib/photo.ts';
import {doneMessage, logTitle} from '../lib/toggle.ts';
import {Button, CheckLine, ErrorText, T} from '../ui/kit';
import {Sheet, sheet} from '../ui/sheet';
import {color, fonts} from '../ui/theme';
import {toast} from '../ui/toast';
import {openConfirm} from './confirm';

export function openEditor(id: string) {
  const {boards, active} = getBoards();
  const board = boards[active];
  const entry = M.locate(board, id);
  if (entry) sheet.open(<GoalEditor board={board} entry={entry} subtitle={entry.kind === 'action' ? M.entryLabel(board, entry) : undefined} />);
}

function GoalEditor({board, entry, subtitle}: {board: Board; entry: Entry; subtitle?: string}) {
  const {goal, id, kind} = entry;
  const boardKey = board.key;
  const plain = M.isPlain(board);
  const words = M.wordsOf(board);
  const [text, setText] = useState(goal.text);
  const log = M.isLog(board);
  // Filling a cell of a log means it was done
  const record = log && kind === 'action' && !M.filled(goal);
  const [done, setDone] = useState(Boolean(goal.doneAt) || record);
  const [photo, setPhoto] = useState(goal.photo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const type = kind === 'core' ? words.core : kind === 'goal' ? words.area : words.action;

  async function pick(source: 'camera' | 'library') {
    setError('');
    setBusy(true);
    try {
      const picked = await choosePhoto(source);
      if (picked) setPhoto(picked);
    } catch (reason: any) {
      setError(/[가-힣]/.test(reason?.message ?? '') ? reason.message : '사진을 가져오지 못했어요.');
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (busy) return;
    const title = text.trim() || (record ? logTitle() : '');
    if (!title && !photo) return setError('이름을 입력하거나 사진을 넣어 주세요.');
    setBusy(true);
    sheet.lock(true);
    try {
      await saveGoal(boardKey, id, current => ({text: title, doneAt: done ? current.doneAt ?? new Date().toISOString() : null, photo}));
      sheet.close();
      toast(done && !goal.doneAt ? doneMessage(boardKey) : '저장했어요.');
    } catch {
      setError('저장하지 못했어요. 기기 저장 공간을 확인해 주세요.');
      setBusy(false);
      sheet.lock(false);
    }
  }

  return (
    <Sheet title={type + (M.filled(goal) ? ' 편집' : ' 추가')} subtitle={subtitle} footer={<>
      {M.filled(goal) && <Button label="삭제" kind="danger" style={{marginRight: 'auto'}} disabled={busy} onPress={() => openConfirm({
        title: '이 칸을 비울까요?', copy: '내용과 완료 기록, 사진이 함께 삭제돼요.', label: '삭제',
        run: () => saveGoal(boardKey, id, M.emptyGoal), done: '칸을 비웠어요.', back: () => openEditor(id)
      })} />}
      <Button label="취소" disabled={busy} onPress={sheet.close} />
      <Button label="저장" kind="primary" disabled={busy} onPress={save} />
    </>}>
      <T size={14} w={700} style={{marginBottom: 7}}>{plain || log ? '내용' : '목표 이름'}</T>
      <Input value={text} onChangeText={setText} label="목표 이름" placeholder={record ? `비워 두면 ${logTitle()}` : plain || log ? '짧게 적어 보세요' : '목표 또는 사진 제목'} maxLength={M.maxText} autoFocus={!goal.photo} onSubmit={save} />
      {!plain && <CheckLine checked={done} onChange={setDone} label="완료했어요" />}
      {photo ? <Image source={{uri: photo}} style={styles.preview} resizeMode="contain" accessibilityLabel="인증 사진 미리보기" /> : null}
      <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: plain ? 12 : 0}}>
        <Button label="앨범" icon="image" disabled={busy} onPress={() => pick('library')} />
        <Button label="카메라" icon="camera" disabled={busy} onPress={() => pick('camera')} />
        {photo ? <Button label="사진 제거" disabled={busy} onPress={() => setPhoto(null)} /> : null}
      </View>
      <T size={13} c={color.muted} style={{marginTop: plain ? 12 : 9}}>사진을 넣으면 만다라트 칸에 바로 보여요.</T>
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}

export function Input({value, onChangeText, label, placeholder, maxLength, autoFocus, onSubmit, capitalize}: {value: string;
  onChangeText: (value: string) => void; label: string; placeholder?: string; maxLength: number; autoFocus?: boolean; onSubmit: () => void; capitalize?: boolean}) {
  return <TextInput value={value} onChangeText={onChangeText} accessibilityLabel={label} placeholder={placeholder} placeholderTextColor={color.subtle}
    maxLength={maxLength} autoFocus={autoFocus} onSubmitEditing={onSubmit} submitBehavior="submit" returnKeyType="done" keyboardAppearance="dark"
    autoCapitalize={capitalize ? 'characters' : 'none'} autoCorrect={!capitalize} selectionColor={color.accent} maxFontSizeMultiplier={1.3} style={styles.input} />;
}

const styles = StyleSheet.create({
  input: {minHeight: 48, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: '#484848', borderRadius: 9, backgroundColor: color.bg,
    color: color.ink, fontSize: 16, fontFamily: fonts[500]},
  preview: {width: '100%', height: 200, borderRadius: 8, backgroundColor: color.bg, marginBottom: 10}
});
