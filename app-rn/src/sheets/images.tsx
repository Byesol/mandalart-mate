// Saves the board, or chosen goals, as a PNG. The picture is laid out behind the app and captured from there.
import {useEffect, useRef, useState} from 'react';
import type {ComponentRef, ReactNode} from 'react';
import {Image, PixelRatio, StyleSheet, View} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {File, Paths} from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {captureRef} from 'react-native-view-shot';
import {getBoards} from '../lib/boards.ts';
import * as M from '../lib/model.ts';
import type {Board, Entry} from '../lib/model.ts';
import {createStore, useStore} from '../lib/store.ts';
import {canSave, savedText, saveLabel, saveToGallery} from '../lib/gallery.ts';
import {Grid, PhotoReady} from '../ui/grid';
import {Icon} from '../ui/icon';
import {Button, CheckLine, ErrorText, Note, Progress, T, TextLink} from '../ui/kit';
import {Sheet, sheet} from '../ui/sheet';
import {color, fonts} from '../ui/theme';
import {toast} from '../ui/toast';

type Job = {id: number; node: ReactNode; photos: number; resolve: (uri: string) => void; reject: (error: unknown) => void};
const jobs = createStore<{job: Job | null}>({job: null});
let lastJob = 0;
let photoReady = () => {};
const noop = () => {};
const px = (value: number) => value / PixelRatio.get();

function capture(node: ReactNode, photos: number): Promise<string> {
  jobs.get().job?.reject(new Error('Replaced'));
  return new Promise<string>((resolve, reject) => jobs.set({job: {id: ++lastJob, node, photos, resolve, reject}})).finally(() => jobs.set({job: null}));
}

export function CaptureHost() {
  const {job} = useStore(jobs);
  return job ? <CaptureStage key={job.id} job={job} /> : null;
}

function CaptureStage({job}: {job: Job}) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [laidOut, setLaidOut] = useState(false);
  useEffect(() => {
    if (!laidOut) return;
    let remaining = job.photos;
    let timer: ReturnType<typeof setTimeout>;
    const shoot = () => {
      photoReady = () => {};
      // Two frames later the last decoded photo is on screen.
      requestAnimationFrame(() => requestAnimationFrame(() => captureRef(ref, {format: 'png', result: 'tmpfile'}).then(job.resolve, job.reject)));
    };
    photoReady = () => {
      remaining--;
      if (remaining <= 0) { clearTimeout(timer); shoot(); }
    };
    timer = setTimeout(shoot, job.photos ? 2500 : 60);
    return () => { clearTimeout(timer); photoReady = () => {}; };
  }, [laidOut]);
  return (
    <View pointerEvents="none" aria-hidden style={{position: 'absolute', top: 0, left: 0}}>
      <View ref={ref} collapsable={false} onLayout={() => setLaidOut(true)}>{job.node}</View>
    </View>
  );
}

const ImageText = ({size, w, c, lines, style, children}: {size: number; w: keyof typeof fonts; c: string; lines?: number; style?: object; children: ReactNode}) =>
  <T allowFontScaling={false} numberOfLines={lines} size={px(size)} w={w} c={c} style={[{lineHeight: px(size * 1.2)}, style]}>{children}</T>;
const Photo = ({uri, style}: {uri: string; style: object}) => <Image source={{uri}} style={style} resizeMode="cover" fadeDuration={0} onLoadEnd={() => photoReady()} />;

// The board exactly as the app draws it, without the marks only its owner needs.
const boardWidth = 380;
function BoardImage({board}: {board: Board}) {
  const {total, done, percent} = M.progress(board);
  return (
    <PhotoReady.Provider value={() => photoReady()}>
      <View style={{width: boardWidth + 32, padding: 16, paddingBottom: 18, backgroundColor: color.bg}}>
        <T allowFontScaling={false} size={12} w={800} c={color.accent}>만다메</T>
        <View style={{flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: 3, marginBottom: 12}}>
          <T allowFontScaling={false} numberOfLines={2} size={23} w={800} tight={0.055} style={{flex: 1, lineHeight: 29}}>{board.core.text || '내 만다라트'}</T>
          {M.isPlain(board) || !total ? null : <View style={{alignItems: 'flex-end', paddingBottom: 3}}>
            <T allowFontScaling={false} size={17} w={800} c={color.accent}>{percent}%</T>
            <View style={{width: 67, marginTop: 3, marginBottom: 4}}><Progress percent={percent} height={4} /></View>
            <T allowFontScaling={false} size={11.5} c={color.muted}>{M.isLog(board) ? `64칸 중 ${done}칸 완료` : `실행 목표 ${total}개 중 ${done}개 완료`}</T>
          </View>}
        </View>
        <Grid readonly board={board} width={boardWidth} onPress={noop} />
      </View>
    </PhotoReady.Provider>
  );
}

function GoalsImage({entries, photos}: {entries: Entry[]; photos: boolean}) {
  return (
    <View style={{width: px(800), padding: px(40), gap: px(8), backgroundColor: '#111111'}}>
      <ImageText size={22} w={700} c="#d8ef96">만다메</ImageText>
      <ImageText size={38} w={800} c="#d8ef96" style={{marginBottom: px(14)}}>공유한 목표 · {entries.length}개</ImageText>
      {entries.map(({goal, id}) => (
        <View key={id} style={{flexDirection: 'row', alignItems: 'center', gap: px(12), padding: px(16), borderRadius: px(12), backgroundColor: '#202027'}}>
          <View style={{width: px(28), height: px(28), borderRadius: px(6), alignItems: 'center', justifyContent: 'center', backgroundColor: goal.doneAt ? '#d8ef96' : '#32313c'}}>
            {goal.doneAt ? <Icon name="check" size={px(20)} color="#232817" stroke={3} /> : null}
          </View>
          <View style={{flex: 1, gap: px(3)}}>
            <ImageText size={24} w={700} c="#f6f5f9" lines={4}>{M.goalTitle(goal)}</ImageText>
            <ImageText size={18} w={500} c="#aaa9b5">{goal.doneAt ? '완료' : '진행 중'}</ImageText>
          </View>
          {photos && goal.photo ? <Photo uri={goal.photo} style={{width: px(82), height: px(82), borderRadius: px(8)}} /> : null}
        </View>
      ))}
    </View>
  );
}

async function named(uri: string, name: string) {
  const file = new File(Paths.cache, name);
  await new File(uri.startsWith('file:') ? uri : 'file://' + uri).copy(file, {overwrite: true});
  return file;
}
async function saveFile(uri: string, name: string) {
  const saved = await saveToGallery((await named(uri, name)).uri);
  toast(saved ? savedText : '설정에서 만다메의 사진 권한을 허용해 주세요.');
  return saved;
}
async function shareFile(uri: string, name: string) {
  const file = await named(uri, name);
  await Sharing.shareAsync(file.uri, {mimeType: 'image/png', UTI: 'public.png', dialogTitle: '만다라트 이미지'});
}

export const openImages = () => sheet.open(<Images />);
function Images() {
  const [busy, setBusy] = useState(false);
  async function make(finish: typeof shareFile | typeof saveFile) {
    setBusy(true);
    try {
      const {boards, active} = getBoards();
      const board = boards[active];
      const uri = await capture(<BoardImage board={board} />, photoCount(board));
      await finish(uri, '내-만다라트.png');
      sheet.close();
    } catch {
      toast('이미지를 만들지 못했어요. 다시 시도해 주세요.');
      setBusy(false);
    }
  }
  return (
    <Sheet title="이미지 저장">
      {canSave ? <Button kind="primary" icon="download" label={saveLabel} disabled={busy} onPress={() => make(saveFile)} /> : null}
      <Button icon="share" kind={canSave ? 'secondary' : 'primary'} label={canSave ? '공유하기' : '9×9 전체판 저장·공유'} disabled={busy} onPress={() => make(shareFile)} style={{marginTop: canSave ? 8 : 0}} />
      <Button label="고른 목표만 이미지로 만들기" disabled={busy} onPress={() => sheet.open(<PickGoals />)} style={{marginTop: 8}} />
    </Sheet>
  );
}
// Area goals with a photo appear twice on the board.
const photoCount = (board: Board) => M.palettes.flatMap((_, block) => M.palettes.map((_, position) => M.boardCell(board, block, position)))
  .filter(entry => entry.goal.photo).length;

function PickGoals({initial, initialPhotos = false}: {initial?: Set<string>; initialPhotos?: boolean}) {
  const [{boards, active}] = useState(getBoards);
  const board = boards[active];
  const goals = M.populatedGoals(board);
  const [chosen, setChosen] = useState(initial ?? new Set<string>());
  const [photos, setPhotos] = useState(initialPhotos);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const entries = goals.filter(entry => chosen.has(entry.id));
  const all = goals.length > 0 && entries.length === goals.length;

  async function make() {
    setBusy(true);
    setError('');
    try {
      const uri = await capture(<GoalsImage entries={entries} photos={photos} />, photos ? entries.filter(entry => entry.goal.photo).length : 0);
      sheet.open(<Preview uri={uri} entries={entries} back={() => sheet.open(<PickGoals initial={chosen} initialPhotos={photos} />)} />);
    } catch {
      setError('이미지를 만들지 못했어요. 다시 시도해 주세요.');
      setBusy(false);
    }
  }
  if (!goals.length) return <Sheet title="목표 고르기"><Note>만다라트에 목표를 추가하면 이미지로 저장할 수 있어요.</Note></Sheet>;
  return (
    <Sheet title="목표 고르기" subtitle="선택한 목표만 이미지에 담겨요." footer={<>
      <Button label="취소" onPress={sheet.close} />
      <Button label="이미지 만들기" kind="primary" disabled={busy || !entries.length} onPress={make} />
    </>}>
      <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'}}>
        <T size={13.5} c={color.muted}>{entries.length}개 선택</T>
        <TextLink label={all ? '전체 해제' : '전체 선택'} c={color.accent} onPress={() => setChosen(new Set(all ? [] : goals.map(entry => entry.id)))} />
      </View>
      <View style={styles.list}>
        {goals.map((entry, index) => <CheckLine key={entry.id} checked={chosen.has(entry.id)} label={M.goalTitle(entry.goal)}
          detail={M.entryLabel(board, entry) + (entry.goal.doneAt ? ' · 완료' : '')} style={index ? styles.divided : undefined} onChange={on => {
            const next = new Set(chosen);
            if (on) next.add(entry.id); else next.delete(entry.id);
            setChosen(next);
          }} />)}
      </View>
      <CheckLine checked={photos} onChange={setPhotos} label="사진도 포함" />
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}

function Preview({uri, entries, back}: {uri: string; entries: Entry[]; back: () => void}) {
  const text = entries.map(entry => (entry.goal.doneAt ? '✓ ' : '□ ') + M.goalTitle(entry.goal)).join('\n');
  return (
    <Sheet title="이미지 미리보기" subtitle={`선택한 목표 ${entries.length}개`} footer={<>
      <Button label="다시 고르기" onPress={back} />
      <Button label="텍스트 복사" onPress={() => Clipboard.setStringAsync(text).then(() => toast('선택한 목표를 복사했어요.'))} />
      <Button label={canSave ? '공유하기' : '저장·공유'} kind={canSave ? 'secondary' : 'primary'} onPress={() => shareFile(uri, '만다라트-공유-목표.png').catch(() => toast('이미지를 공유하지 못했어요.'))} />
      {canSave ? <Button label={saveLabel} kind="primary" onPress={() => saveFile(uri, '만다라트-공유-목표.png').catch(() => toast('이미지를 저장하지 못했어요.'))} /> : null}
    </>}>
      <Image source={{uri: uri.startsWith('/') ? 'file://' + uri : uri}} style={{width: '100%', height: 300, borderRadius: 8, backgroundColor: color.bg}} resizeMode="contain" accessibilityLabel="선택한 목표의 이미지" />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: {paddingHorizontal: 12, borderWidth: 1, borderColor: color.line, borderRadius: 10, backgroundColor: color.bg},
  divided: {borderTopWidth: 1, borderTopColor: color.line}
});
