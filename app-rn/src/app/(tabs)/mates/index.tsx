import {useCallback, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useFocusEffect, useRouter} from 'expo-router';
import {demoName} from '../../../lib/config.ts';
import {loadMates, markSeen, mateAction, useMates} from '../../../lib/mates.ts';
import * as M from '../../../lib/model.ts';
import {session} from '../../../lib/session';
import {byRecency, isAction, mateBoards, stats} from '../../../lib/social.ts';
import type {Friend, Post} from '../../../lib/social.ts';
import {useStore} from '../../../lib/store.ts';
import {openConfirm} from '../../../sheets/confirm';
import {HandleForm, openHandle, openInvite} from '../../../sheets/mates';
import {openVisibility} from '../../../sheets/board-menu';
import {LoginButtons} from '../../../sheets/settings';
import {Icon} from '../../../ui/icon';
import {Button, Note, Panel, T, TextLink, Title} from '../../../ui/kit';
import {Avatar, Feed, MiniBoard} from '../../../ui/mate-parts';
import {Screen} from '../../../ui/screen';
import {color} from '../../../ui/theme';
import {toast} from '../../../ui/toast';

export default function Mates() {
  const {user} = useStore(session);
  const {data, error} = useMates();
  const [refreshing, setRefreshing] = useState(false);
  useFocusEffect(useCallback(() => { void loadMates().then(markSeen); }, [user]));

  if (!user) {
    return (
      <Screen>
        <Title style={{marginBottom: 14}}>메이트</Title>
        <Panel>
          <T size={18} w={800} style={{marginBottom: 7}}>로그인하고 메이트와 함께해요</T>
          <Note style={{marginBottom: 14}}>친구를 연결하고 서로의 목표판에 좋아요로 응원할 수 있어요. 로그인하면 목표판도 클라우드에 자동 저장돼요.</Note>
          <LoginButtons />
        </Panel>
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen>
        <Title style={{marginBottom: 14}}>메이트</Title>
        <Panel style={{gap: 10}}>
          <Note>{error || '메이트를 불러오는 중이에요.'}</Note>
          {error ? <Button label="다시 불러오기" onPress={() => { void loadMates(); }} /> : null}
        </Panel>
      </Screen>
    );
  }

  if (!data.profile.handle) {
    return (
      <Screen>
        <Title style={{marginBottom: 14}}>메이트</Title>
        <Panel><T size={18} w={800} style={{marginBottom: 7}}>먼저 아이디를 정해 주세요</T><HandleForm profile={data.profile} /></Panel>
      </Screen>
    );
  }

  const friends = data.connections.filter(friend => friend.status === 'accepted');
  const requests = data.connections.filter(friend => friend.status === 'pending');
  const byFriend = new Map(friends.map(friend => [friend.code, mateBoards(data.posts.filter(post => post.code === friend.code), friend.boards)]));
  const likes = data.received.filter(item => item.cheerAt).slice(0, 3);
  const feed = data.posts.filter(post => isAction(post.id)).sort(byRecency).slice(0, 20);
  async function refresh() {
    setRefreshing(true);
    await loadMates();
    setRefreshing(false);
  }
  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <View style={styles.heading}>
        <Title>메이트</Title>
        <Button kind="primary" icon="plus" label="추가" onPress={openInvite} />
      </View>
      {requests.length > 0 && <View style={[styles.card, {marginBottom: 14, paddingVertical: 2}]}>{requests.map((friend, index) => <Request key={friend.code} friend={friend} divided={index > 0} />)}</View>}
      {friends.length ? (
        <View style={styles.cards}>{friends.map(friend => <MateCard key={friend.code} friend={friend} boards={byFriend.get(friend.code)!} />)}</View>
      ) : (
        <Panel style={{marginBottom: 16, gap: 8}}>
          <Note>메이트를 추가하면 서로의 목표판을 보고 좋아요로 응원할 수 있어요.</Note>
          <T size={13} c={color.muted} style={{lineHeight: 20}}>먼저 체험해 보려면 “추가”에서 아이디 <T size={13} w={700}>{demoName}</T>를 입력해 보세요.</T>
        </Panel>
      )}
      <View style={[styles.card, styles.me]}>
        <T size={13} c={color.muted} style={{flex: 1, lineHeight: 20}}>
          내 아이디 <T size={14} w={800} c={color.ink} selectable>{data.profile.name}</T>
        </T>
        <TextLink label="아이디 수정" onPress={() => openHandle(data.profile)} />
      </View>
      {likes.length > 0 && (
        <View style={[styles.card, {marginBottom: 18, paddingVertical: 12}]}>
          <T size={15} w={800} accessibilityRole="header" style={{marginBottom: 6}}>받은 좋아요</T>
          {likes.map(item => (
            <View key={item.code + item.id} style={{flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4}}>
              <Icon name="heart" size={15} color={color.like} fill={color.like} />
              <T size={13.8} style={{flex: 1, lineHeight: 20}}><T size={13.8} w={700}>{item.name}</T>님이 ‘{item.title}’{M.objectParticle(item.title)} 좋아해요</T>
              <T size={12} c={color.muted}>{M.ago(item.cheerAt!)}</T>
            </View>
          ))}
        </View>
      )}
      {(feed.length > 0 || friends.length > 0) && (
        <View style={styles.heading}>
          <T size={16.8} w={800} accessibilityRole="header">최근 소식</T>
          {friends.length > 0 && <Button icon="eye" label="내 목표판 공개" onPress={openVisibility} />}
        </View>
      )}
      {feed.length > 0 ? <Feed posts={feed} showName multiBoard={code => (byFriend.get(code)?.length ?? 0) > 1} /> :
        friends.length > 0 ? <Panel><Note>메이트가 목표를 공개하면 여기에 보여요.</Note></Panel> : null}
    </Screen>
  );
}

function Request({friend, divided}: {friend: Friend; divided: boolean}) {
  const [busy, setBusy] = useState(false);
  async function respond(accept: boolean) {
    setBusy(true);
    try { await mateAction('respond', {code: friend.code, accept}); } catch (error: any) { toast(error.message); } finally { setBusy(false); }
  }
  return (
    <View style={[{flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 8}, divided && {borderTopWidth: 1, borderTopColor: color.line}]}>
      <Avatar name={friend.name} />
      <View style={{flex: 1}}>
        <T size={14.7} w={700}>{friend.name}</T>
        <T size={12.2} c={color.muted}>{friend.outgoing ? '응답을 기다리는 중' : '메이트 요청'}</T>
      </View>
      {!friend.outgoing && <>
        <Button kind="primary" label="수락" disabled={busy} onPress={() => respond(true)} />
        <Button label="거절" disabled={busy} onPress={() => respond(false)} />
        <TextLink label="차단" onPress={() => openConfirm({
          title: `${friend.name}님을 차단할까요?`, copy: '요청이 사라지고, 상대는 다시 요청을 보낼 수 없어요.', label: '차단',
          run: () => mateAction('block', {code: friend.code}), done: '차단했어요.'
        })} />
      </>}
    </View>
  );
}

function MateCard({friend, boards}: {friend: Friend; boards: {posts: Post[]; title: string; theme?: string}[]}) {
  const router = useRouter();
  const count = stats(boards.flatMap(board => board.posts));
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(`/mates/${friend.code}`)} style={({pressed}) => [styles.mate, pressed && {transform: [{scale: 0.98}]}]}>
      <View>
        <MiniBoard posts={boards[0]?.posts ?? []} theme={boards[0]?.theme} />
        {boards.length > 1 && <View style={styles.count}><T size={11.2} w={700}>목표판 {boards.length}개</T></View>}
      </View>
      <View style={{gap: 2}}>
        <T size={15.4} w={800} numberOfLines={1}>{friend.name}</T>
        <T size={12.5} c={color.muted} numberOfLines={1}>{boards[0]?.title ?? '공개한 목표판 없음'}</T>
        <T size={12.2} w={700} c={color.accent}>{count.total ? `완료 ${count.done} / ${count.total}` : '공개한 목표 없음'}</T>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heading: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 11},
  card: {borderWidth: 1, borderColor: color.line, borderRadius: 13, paddingHorizontal: 12, backgroundColor: color.surface},
  cards: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginBottom: 16},
  mate: {width: '48.6%', gap: 9, padding: 10, borderWidth: 1, borderColor: color.line, borderRadius: 14, backgroundColor: color.surface},
  count: {position: 'absolute', right: 6, bottom: 6, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, backgroundColor: '#000000cc'},
  me: {flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, marginBottom: 16}
});
