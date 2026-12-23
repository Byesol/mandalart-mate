import {useEffect, useState} from 'react';
import {Image, Pressable, Share, StyleSheet, View} from 'react-native';
import {demoName} from '../lib/config.ts';
import {mateAction, matePhoto, toggleLike, useMates} from '../lib/mates.ts';
import * as M from '../lib/model.ts';
import {handleRule, validHandle} from '../lib/social.ts';
import type {Post} from '../lib/social.ts';
import {Icon} from '../ui/icon';
import {Button, CheckLine, ErrorText, Note, T, TextLink} from '../ui/kit';
import {Sheet, sheet} from '../ui/sheet';
import {color} from '../ui/theme';
import {toast} from '../ui/toast';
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
  const [name, setName] = useState('');
  const {busy, error, setError, submit} = useSubmit();
  const mine = data?.profile.name ?? '';
  function send() {
    const value = name.trim().replace(/^@/, '');
    if (!validHandle(value)) return setError('메이트 아이디를 확인해 주세요.');
    void submit(() => mateAction('request', {handle: value}), value === demoName ? '데모 메이트와 연결했어요.' : '메이트 요청을 보냈어요.');
  }
  return (
    <Sheet title="메이트 추가" subtitle="친구의 아이디를 입력하면 요청이 가고, 친구가 수락하면 연결돼요.">
      <Input value={name} onChangeText={setName} label="친구 아이디" placeholder="친구 아이디" maxLength={16} autoFocus onSubmit={send} />
      <ErrorText>{error}</ErrorText>
      <Button kind="primary" label="연결 요청 보내기" disabled={busy || !name.trim()} onPress={send} style={{marginTop: 10}} />
      <View style={styles.links}>
        <T size={13.5} c={color.muted}>내 아이디 <T size={13.5} w={700} selectable>{mine}</T></T>
        <TextLink label="친구에게 알려주기" size={13.5} c={color.accent} onPress={() => {
          Share.share({message: '만다라트 메이트에서 나를 메이트로 추가해 줘! 내 아이디: ' + mine}).catch(() => toast('공유하지 못했어요.'));
        }} />
      </View>
      <View style={styles.links}>
        <T size={13.5} c={color.muted}>먼저 체험해 보려면</T>
        <TextLink label={demoName} size={13.5} c={color.accent} onPress={() => setName(demoName)} />
      </View>
    </Sheet>
  );
}

type Profile = {name: string; handle: boolean};
export const openHandle = (profile: Profile) => sheet.open(
  <Sheet title={profile.handle ? '아이디 수정' : '아이디를 정해 주세요'}><HandleForm profile={profile} autoFocus /></Sheet>
);
export function HandleForm({profile, autoFocus}: {profile: Profile; autoFocus?: boolean}) {
  // Names given by the server ("메이트 1A2B") are not valid ids, so they are not suggested.
  const [value, setValue] = useState(validHandle(profile.name) ? profile.name : '');
  const {busy, error, setError, submit} = useSubmit();
  function save() {
    if (!validHandle(value)) return setError(`아이디는 ${handleRule}까지 쓸 수 있어요.`);
    void submit(() => mateAction('handle', {name: value.trim()}), profile.handle ? '아이디를 바꿨어요.' : '아이디를 정했어요.');
  }
  return (
    <>
      <Note style={{marginBottom: 10}}>메이트에게 보이는 이름이자, 친구가 나를 찾는 하나뿐인 아이디예요. {handleRule}.</Note>
      <Input value={value} onChangeText={setValue} label="내 아이디" placeholder="아이디" maxLength={15} autoFocus={autoFocus} onSubmit={save} />
      <ErrorText>{error}</ErrorText>
      <Button kind="primary" label="저장" disabled={busy || !value.trim()} onPress={save} style={{marginTop: 10}} />
      {!profile.handle && (
        <View style={styles.notice}>
          <Icon name="eye" size={18} color={color.accent} />
          <T size={13.5} style={{flex: 1, lineHeight: 21}}>아이디를 정하면 연결된 모든 메이트에게 내 목표와 사진이 기본으로 공개돼요. 목표판이나 칸마다 언제든 숨길 수 있어요.</T>
        </View>
      )}
    </>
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
  links: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 4},
  notice: {flexDirection: 'row', gap: 10, marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: '#282828'},
  list: {paddingHorizontal: 12, borderWidth: 1, borderColor: color.line, borderRadius: 10, backgroundColor: color.bg},
  divided: {borderTopWidth: 1, borderTopColor: color.line},
  like: {width: 48, height: 48, alignItems: 'center', justifyContent: 'center'},
  likeWide: {flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 46, paddingHorizontal: 18, borderWidth: 1, borderColor: color.line, borderRadius: 12},
  radioRow: {flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46},
  radio: {width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: '#6a6a6a'}
});
