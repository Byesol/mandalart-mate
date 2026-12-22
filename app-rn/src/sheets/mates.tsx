import {useEffect, useState} from 'react';
import {Image, Pressable, Share, StyleSheet, View} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {useBoards} from '../lib/boards.ts';
import {demoCode} from '../lib/config.ts';
import {mateAction, matePhoto, shareGoals, toggleLike, useMates} from '../lib/mates.ts';
import * as M from '../lib/model.ts';
import {cleanCode, ownEntries} from '../lib/social.ts';
import type {Friend, Post} from '../lib/social.ts';
import {Icon} from '../ui/icon';
import {Button, CheckLine, ErrorText, Note, T, TextLink} from '../ui/kit';
import {Sheet, sheet} from '../ui/sheet';
import {color} from '../ui/theme';
import {toast} from '../ui/toast';
import {openConfirm} from './confirm';
import {Input} from './goal-editor';

// Runs a server change from a sheet: locks it, shows the error in place, closes on success.
function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(work: () => Promise<unknown>, message?: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    sheet.lock(true);
    try {
      await work();
      sheet.close();
      if (message) toast(message);
    } catch (reason: any) {
      setError(reason.message);
      setBusy(false);
      sheet.lock(false);
    }
  }
  return {busy, error, setError, submit};
}

export const openInvite = () => sheet.open(<Invite />);
function Invite() {
  const {data} = useMates();
  const [code, setCode] = useState('');
  const {busy, error, setError, submit} = useSubmit();
  const mine = data?.profile.code ?? '';
  function send() {
    const value = cleanCode(code);
    if (!/^[A-F0-9]{14}$/.test(value)) return setError('14자리 메이트 코드를 확인해 주세요.');
    void submit(() => mateAction('request', {code: value}), value === demoCode ? '데모 메이트와 연결했어요.' : '메이트 요청을 보냈어요.');
  }
  return (
    <Sheet title="메이트 추가" subtitle="친구에게 내 코드를 보내거나 받은 코드를 입력하세요.">
      <View style={styles.codeBox}>
        <T size={12.8} c={color.muted}>내 코드</T>
        <T size={17} w={700} tight={-0.05} selectable>{mine}</T>
        <View style={{flexDirection: 'row', gap: 8, marginTop: 6}}>
          <Button label="복사" style={{flex: 1}} onPress={() => Clipboard.setStringAsync(mine).then(() => toast('메이트 코드를 복사했어요.'))} />
          <Button label="공유" icon="share" style={{flex: 1}} onPress={() => {
            Share.share({message: '만다라트 메이트에서 나를 메이트로 추가해 줘! 내 코드: ' + mine}).catch(() => toast('공유하지 못했어요.'));
          }} />
        </View>
      </View>
      <T size={14} w={700} style={{marginBottom: 7}}>친구 코드</T>
      <Input value={code} onChangeText={setCode} label="친구 코드" placeholder="14자리 코드" maxLength={30} capitalize onSubmit={send} />
      <ErrorText>{error}</ErrorText>
      <Button kind="primary" label="연결 요청 보내기" disabled={busy || !code.trim()} onPress={send} style={{marginTop: 10}} />
      <View style={{flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6}}>
        <T size={13} c={color.muted}>체험용 데모 메이트 코드</T>
        <TextLink label={demoCode} size={13} c={color.accent} onPress={() => setCode(demoCode)} />
      </View>
    </Sheet>
  );
}

export const openName = (name: string) => sheet.open(<Name name={name} />);
function Name({name}: {name: string}) {
  const [value, setValue] = useState(name);
  const {busy, error, submit} = useSubmit();
  const save = () => { if (value.trim()) void submit(() => mateAction('profile', {name: value.trim()}), '이름을 바꿨어요.'); };
  return (
    <Sheet title="이름 수정" subtitle="메이트에게 보이는 이름이에요.">
      <Input value={value} onChangeText={setValue} label="메이트에게 보이는 이름" maxLength={20} autoFocus onSubmit={save} />
      <ErrorText>{error}</ErrorText>
      <Button kind="primary" label="저장" disabled={busy || !value.trim()} onPress={save} style={{marginTop: 10}} />
    </Sheet>
  );
}

export function openSharing(friends: Friend[], code?: string) {
  const friend = friends.find(item => item.code === code) ?? (friends.length === 1 ? friends[0] : null);
  if (friend) return sheet.open(<Sharing friend={friend} />);
  sheet.open(
    <Sheet title="누구에게 공개할까요?">
      {friends.map(item => <Button key={item.code} left label={item.name} onPress={() => sheet.open(<Sharing friend={item} />)} style={{marginBottom: 8}} />)}
    </Sheet>
  );
}

function Sharing({friend}: {friend: Friend}) {
  const {data} = useMates();
  const {boards} = useBoards();
  const selected = data?.selected.filter(item => item.code === friend.code) ?? [];
  const entries = ownEntries(boards);
  const [chosen, setChosen] = useState(() => new Set(selected.map(item => item.id)));
  const [photos, setPhotos] = useState(selected.some(item => item.allowPhoto));
  const {busy, error, submit} = useSubmit();
  const all = entries.length > 0 && entries.every(entry => chosen.has(entry.fullId));

  function toggle(id: string, on: boolean) {
    const next = new Set(chosen);
    if (on) next.add(id); else next.delete(id);
    setChosen(next);
  }
  return (
    <Sheet title={friend.name + '에게 공개'} subtitle="체크한 목표만 이 메이트에게 보여요." footer={<>
      <Button label="연결 해제" kind="danger" disabled={busy} style={{marginRight: 'auto'}} onPress={() => openConfirm({
        title: '메이트 연결 해제', copy: '연결을 끊으면 서로 공개한 목표와 사진이 소식에서 사라져요.', label: '연결 해제',
        run: () => mateAction('remove', {code: friend.code}), done: '메이트 연결을 해제했어요.', back: () => sheet.open(<Sharing friend={friend} />)
      })} />
      <Button label="저장" kind="primary" disabled={busy} onPress={() => submit(() => shareGoals(friend.code, chosen, photos), '메이트 공개 설정을 저장했어요.')} />
    </>}>
      {!entries.length ? <Note>목표판에 목표를 만든 뒤 공개할 수 있어요.</Note> : <>
        <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'}}>
          <T size={13.5} c={color.muted}>{entries.filter(entry => chosen.has(entry.fullId)).length}개 선택</T>
          <TextLink label={all ? '전체 해제' : '전체 선택'} c={color.accent} onPress={() => setChosen(new Set(all ? [] : entries.map(entry => entry.fullId)))} />
        </View>
        {boards.map((board, index) => {
          const items = entries.filter(entry => entry.board === board);
          return items.length ? (
            <View key={board.key}>
              {boards.length > 1 && <T size={14} w={800} accessibilityRole="header" style={{marginTop: 12, marginBottom: 6}}>{M.boardName(board, index)}</T>}
              <View style={styles.list}>
                {items.map((entry, position) => <CheckLine key={entry.fullId} checked={chosen.has(entry.fullId)} onChange={on => toggle(entry.fullId, on)}
                  label={M.goalTitle(entry.goal)} detail={M.entryLabel(board, entry)} style={position ? styles.divided : undefined} />)}
              </View>
            </View>
          ) : null;
        })}
        <CheckLine checked={photos} onChange={setPhotos} label="선택한 목표의 사진도 공개" />
      </>}
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}

export function LikeButton({post, wide}: {post: Post; wide?: boolean}) {
  const liked = Boolean(post.cheer);
  const [busy, setBusy] = useState(false);
  async function press() {
    if (busy) return;
    setBusy(true);
    try { await toggleLike(post); } catch (error: any) { toast(error.message); } finally { setBusy(false); }
  }
  return (
    <Pressable accessibilityRole="button" accessibilityState={{selected: liked}} accessibilityLabel={liked ? '좋아요 취소' : '좋아요'} onPress={press}
      style={wide ? styles.likeWide : styles.like}>
      <Icon name="heart" size={21} color={liked ? color.like : '#8a8a8a'} fill={liked ? color.like : 'none'} />
      {wide && <T size={15} w={700}>{liked ? '좋아요 취소' : '좋아요'}</T>}
    </Pressable>
  );
}

export function MatePhoto({post, style}: {post: Post; style: object}) {
  const [uri, setUri] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    matePhoto(post).then(value => { if (live) setUri(value); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [post.code, post.id, post.updatedAt]);
  if (failed) return null;
  return uri ? <Image source={{uri}} style={style} resizeMode="cover" accessibilityLabel={post.title + ' 사진'} /> : <View style={[style, {backgroundColor: '#222'}]} />;
}

export const openPost = (post: Post) => sheet.open(<PostSheet initial={post} />);
function PostSheet({initial}: {initial: Post}) {
  const {data} = useMates();
  const post = data?.posts.find(item => item.code === initial.code && item.id === initial.id) ?? initial;
  const when = post.doneAt ? '완료 · ' + M.shortDate(post.doneAt) : '진행 중';
  return (
    <Sheet title={post.title} subtitle={[post.name, post.area, when].filter(Boolean).join(' · ')}>
      {post.hasPhoto ? <MatePhoto post={post} style={{width: '100%', aspectRatio: 1, borderRadius: 10, marginBottom: 6}} /> : null}
      <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8}}>
        <LikeButton post={post} wide />
        <TextLink label="신고" onPress={() => sheet.open(<Report post={post} />)} />
      </View>
    </Sheet>
  );
}

const reasons = [['abuse', '욕설·괴롭힘'], ['sexual', '음란·선정적 내용'], ['violence', '폭력·위험한 내용'], ['spam', '스팸·광고'], ['other', '기타']];
function Report({post}: {post: Post}) {
  const [reason, setReason] = useState('abuse');
  const [block, setBlock] = useState(false);
  const {busy, error, submit} = useSubmit();
  return (
    <Sheet title="콘텐츠 신고" subtitle="신고한 내용은 바로 내 소식에서 숨겨지고, 운영자가 24시간 안에 확인해 삭제하거나 이용을 제한해요." footer={<>
      <Button label="취소" disabled={busy} onPress={sheet.close} />
      <Button label="신고하기" kind="primary" disabled={busy} onPress={() => submit(() => mateAction('report', {code: post.code, id: post.id, reason, block}),
        block ? '신고하고 차단했어요. 확인 후 조치할게요.' : '신고를 접수했어요. 확인 후 조치할게요.')} />
    </>}>
      <View accessibilityRole="radiogroup" style={styles.list}>
        {reasons.map(([value, label], index) => (
          <Pressable key={value} accessibilityRole="radio" accessibilityState={{checked: reason === value}} onPress={() => setReason(value)}
            style={[styles.radioRow, index > 0 && styles.divided]}>
            <View style={[styles.radio, reason === value && {borderColor: color.accent, borderWidth: 6}]} />
            <T size={14.7}>{label}</T>
          </Pressable>
        ))}
      </View>
      <CheckLine checked={block} onChange={setBlock} label="이 메이트 차단하기 (연결이 끊기고 상대는 다시 요청할 수 없어요)" style={{marginTop: 6}} />
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  codeBox: {gap: 3, padding: 12, borderWidth: 1, borderColor: color.line, borderRadius: 10, backgroundColor: color.bg, marginBottom: 16},
  list: {paddingHorizontal: 12, borderWidth: 1, borderColor: color.line, borderRadius: 10, backgroundColor: color.bg},
  divided: {borderTopWidth: 1, borderTopColor: color.line},
  like: {width: 48, height: 48, alignItems: 'center', justifyContent: 'center'},
  likeWide: {flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 46, paddingHorizontal: 18, borderWidth: 1, borderColor: color.line, borderRadius: 12},
  radioRow: {flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46},
  radio: {width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: '#6a6a6a'}
});
