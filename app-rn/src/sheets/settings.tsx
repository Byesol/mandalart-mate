import {useState} from 'react';
import {Linking, Pressable, StyleSheet, View} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import Constants from 'expo-constants';
import {cloud, cloudStatus} from '../lib/cloud.ts';
import {contactEmail, siteUrl} from '../lib/config.ts';
import {deleteAccount} from '../lib/mates.ts';
import {dateTime} from '../lib/model.ts';
import {session, signIn, signOut} from '../lib/session';
import type {Provider} from '../lib/session';
import {useStore} from '../lib/store.ts';
import {Icon} from '../ui/icon';
import {Button, ErrorText, T} from '../ui/kit';
import {Sheet, sheet} from '../ui/sheet';
import {color} from '../ui/theme';
import {toast} from '../ui/toast';
import {openConfirm} from './confirm';
import {openIntro} from './intro';

export const openPage = (path: '/privacy' | '/terms' | '/support') =>
  WebBrowser.openBrowserAsync(siteUrl + path).catch(() => toast('페이지를 열지 못했어요.'));
export const openSettings = () => sheet.open(<Settings />);

const providers: [Provider, string][] = [['apple', 'Apple로 로그인'], ['google', 'Google로 계속하기']];
export function LoginButtons() {
  const {ready, pending, error} = useStore(session);
  const message = !ready ? '로그인 상태를 확인하고 있어요.' : pending ? '로그인 화면이 열리고 있어요.' : '';
  return (
    <View style={{gap: 8}}>
      {providers.map(([provider, label]) => (
        <Pressable key={provider} accessibilityRole="button" disabled={!ready || pending} onPress={() => signIn(provider)}
          style={({pressed}) => [styles.login, provider === 'apple' && {backgroundColor: '#000', borderColor: '#ddd'}, (pressed || pending || !ready) && {opacity: 0.7}]}>
          <T size={15.5} w={700} c={provider === 'apple' ? '#fff' : '#151515'}>{label}</T>
        </Pressable>
      ))}
      {error ? <ErrorText>{error}</ErrorText> : message ? <T size={13.5} c={color.muted}>{message}</T> : null}
      <T size={12.8} c={color.muted} style={{lineHeight: 20}}>
        로그인하면 <T size={12.8} c={color.accent} style={styles.underline} accessibilityRole="link" onPress={() => openPage('/terms')}>이용약관</T>과{' '}
        <T size={12.8} c={color.accent} style={styles.underline} accessibilityRole="link" onPress={() => openPage('/privacy')}>개인정보처리방침</T>에 동의하게 돼요. 부적절한 콘텐츠와 괴롭힘은 허용되지 않아요.
      </T>
    </View>
  );
}

function openDeleteAccount() {
  openConfirm({
    title: '계정 삭제',
    copy: '계정을 삭제하면 클라우드에 저장된 만다라트와 사진, 아이디, 메이트 연결, 받은 좋아요가 서버에서 모두 지워지고 되돌릴 수 없어요. 이 기기에 저장된 만다라트는 그대로 남아요.',
    label: '삭제', run: deleteAccount, done: '계정을 삭제했어요.', back: openSettings
  });
}

function Settings() {
  const {user} = useStore(session);
  const status = useStore(cloudStatus);
  const [busy, setBusy] = useState(false);
  const state = status.failed ? '저장하지 못했어요. 연결을 확인해 주세요.' : status.running || status.dirty ? '저장하는 중…' :
    '저장됨' + (status.syncedAt ? ' · ' + dateTime(status.syncedAt) : '');

  async function syncNow() {
    setBusy(true);
    await cloud.sync();
    setBusy(false);
    toast(cloud.failed() ? '동기화하지 못했어요. 잠시 후 다시 시도해 주세요.' : '클라우드와 동기화했어요.');
  }

  return (
    <Sheet title="설정">
      <Group title="도움말" />
      <Button left icon="grid" label="만다라트가 뭐예요?" onPress={() => { sheet.close(); openIntro(); }} style={{marginBottom: 8}} />
      <Button left icon="mail" label="문의하기" onPress={() => {
        Linking.openURL('mailto:' + contactEmail + '?subject=' + encodeURIComponent('[만다메] 문의'))
          .catch(() => toast('메일 앱을 열지 못했어요. ' + contactEmail + '로 보내 주세요.'));
      }} />
      <Button left icon="list" label="도움말·지원" onPress={() => openPage('/support')} style={{marginTop: 8}} />
      <Group title="약관 및 정책" />
      <Button left icon="doc" label="이용약관" onPress={() => openPage('/terms')} />
      <Button left icon="shield" label="개인정보처리방침" onPress={() => openPage('/privacy')} style={{marginTop: 8}} />
      <Group title="클라우드 저장" />
      {user ? <>
        <View style={styles.status}>
          <View style={{flexDirection: 'row', alignItems: 'center', gap: 6}}>
            <Icon name="checkCircle" size={17} color={color.accent} /><T size={15} w={700} c={color.accent}>켜짐</T>
          </View>
          <T size={13} c={color.muted} style={{flexShrink: 1}}>{state}</T>
        </View>
        <Button left label="지금 동기화" disabled={busy} onPress={syncNow} style={{marginTop: 8}} />
      </> : <>
        <T size={14} c={color.muted} style={{lineHeight: 22, marginBottom: 10}}>로그인하면 만다라트가 클라우드에 자동으로 저장돼서, 앱을 다시 설치하거나 다른 기기에서도 그대로 불러올 수 있어요.</T>
        <LoginButtons />
      </>}
      <Group title="계정" />
      {user ? <>
        <Button left label="로그아웃" onPress={() => signOut().catch((error: Error) => toast(error.message))} />
        <Button left kind="danger" label="계정 삭제(탈퇴)" onPress={openDeleteAccount} style={{marginTop: 8}} />
      </> : <T size={14} c={color.muted}>로그인하지 않아도 만다라트는 이 기기에 저장돼요.</T>}
      <T size={12.5} c={color.subtle} style={{marginTop: 18, textAlign: 'center'}}>만다메 {Constants.expoConfig?.version} · 문의 {contactEmail}</T>
    </Sheet>
  );
}

const Group = ({title}: {title: string}) => <T size={12.8} w={700} c={color.subtle} accessibilityRole="header" style={{marginTop: 16, marginBottom: 8}}>{title}</T>;

const styles = StyleSheet.create({
  login: {minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: 'transparent', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center'},
  underline: {textDecorationLine: 'underline'},
  status: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: 12, borderWidth: 1, borderColor: color.line, borderRadius: 10}
});
