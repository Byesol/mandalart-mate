import {useState} from 'react';
import {ScrollView, View} from 'react-native';
import {Redirect, useLocalSearchParams, useRouter} from 'expo-router';
import {loadMates, mateAction, useMates} from '../../../lib/mates.ts';
import {boardFromPosts, byRecency, isAction, localId, mateBoards, stats} from '../../../lib/social.ts';
import {openConfirm} from '../../../sheets/confirm';
import {openVisibility} from '../../../sheets/board-menu';
import {openPost} from '../../../sheets/mates';
import {BackButton} from '../../../ui/back-button';
import {Grid} from '../../../ui/grid';
import {Button, Note, Panel, Pills, T, Title} from '../../../ui/kit';
import {Feed} from '../../../ui/mate-parts';
import {Screen} from '../../../ui/screen';
import {color} from '../../../ui/theme';

export default function Mate() {
  const {code} = useLocalSearchParams<{code: string}>();
  const router = useRouter();
  const {data} = useMates();
  const [selected, setSelected] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const friend = data?.connections.find(item => item.code === code && item.status === 'accepted');
  // Signed out, blocked, disconnected or opened before the list was loaded.
  if (!data || !friend) return <Redirect href="/mates" />;

  const boards = mateBoards(data.posts.filter(post => post.code === code), friend.boards);
  const current = boards.find(board => board.key === selected) ?? boards[0];
  const posts = current?.posts ?? [];
  const count = stats(posts);
  const recent = posts.filter(post => isAction(post.id)).sort(byRecency).slice(0, 8);
  async function refresh() {
    setRefreshing(true);
    await loadMates();
    setRefreshing(false);
  }
  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <BackButton label="메이트" to="/mates" />
      <Title>{friend.name}님의 만다라트</Title>
      <T size={13.5} c={color.muted} style={{marginTop: 4, marginBottom: 13}}>
        {boards.length > 1 ? `목표판 ${boards.length}개 · ` : ''}{count.total ? `실행 목표 ${count.total}개 중 ${count.done}개 완료` : '아직 공개한 실행 목표가 없어요'}
      </T>
      {boards.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow: 0, marginBottom: 13}} contentContainerStyle={{gap: 7}}>
          <Pills items={boards} selected={current.key} onSelect={setSelected} />
        </ScrollView>
      )}
      {posts.length ? <>
        <Grid readonly board={boardFromPosts(posts, current?.theme)} onPress={id => {
          const post = posts.find(item => localId(item.id) === id);
          if (post) openPost(post);
        }} />
        <T size={13} c={color.muted} style={{marginTop: 9, marginHorizontal: 3}}>칸을 누르면 자세히 보고 좋아요를 누를 수 있어요.</T>
      </> : <Panel><Note>아직 나에게 공개한 목표가 없어요.</Note></Panel>}
      <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 13, marginBottom: 18}}>
        <Button icon="eye" label="내 목표판 공개" onPress={openVisibility} />
        <Button label="연결 해제" onPress={() => openConfirm({
          title: '메이트 연결 해제', copy: '연결을 끊으면 서로의 목표와 사진이 더는 보이지 않아요. 나중에 다시 요청할 수 있어요.', label: '연결 해제',
          run: async () => { await mateAction('remove', {code}); router.navigate('/mates'); }, done: '메이트 연결을 해제했어요.'
        })} />
        <Button label="차단" onPress={() => openConfirm({
          title: '메이트 차단', copy: '차단하면 연결이 끊기고 서로의 목표와 사진이 더는 보이지 않아요. 상대는 다시 연결 요청을 보낼 수 없어요.', label: '차단',
          run: async () => { await mateAction('block', {code}); router.navigate('/mates'); }, done: '메이트를 차단했어요.'
        })} />
      </View>
      {recent.length > 0 && <>
        <T size={16.8} w={800} accessibilityRole="header" style={{marginBottom: 11}}>최근 소식</T>
        <Feed posts={recent} multiBoard={() => boards.length > 1} />
      </>}
    </Screen>
  );
}
