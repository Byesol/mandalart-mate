// What happened with mates: requests to answer, likes, new connections and goals they completed.
import {useEffect} from 'react';
import {useRouter} from 'expo-router';
import {Pressable, View} from 'react-native';
import {loadMates, markSeen, useMates} from '../lib/mates.ts';
import * as M from '../lib/model.ts';
import {session} from '../lib/session';
import {alertsOf} from '../lib/social.ts';
import type {Alert} from '../lib/social.ts';
import {useStore} from '../lib/store.ts';
import {Icon} from '../ui/icon';
import type {IconName} from '../ui/icon';
import {Button, Note, T} from '../ui/kit';
import {Request} from '../ui/mate-parts';
import {Sheet, sheet} from '../ui/sheet';
import {color} from '../ui/theme';
import {openPost} from './mates';
import {LoginButtons} from './settings';

export const openAlerts = () => sheet.open(<Alerts />);
function Alerts() {
  const {user} = useStore(session);
  const {data, error, seen} = useMates();
  useEffect(() => { void loadMates().then(markSeen); }, [user]);

  if (!user) return <Sheet title="알림"><Note style={{marginBottom: 14}}>로그인하면 메이트의 요청과 좋아요를 여기서 볼 수 있어요.</Note><LoginButtons /></Sheet>;
  if (!data) {
    return (
      <Sheet title="알림">
        <Note style={{marginBottom: 10}}>{error || '알림을 불러오는 중이에요.'}</Note>
        {error ? <Button label="다시 불러오기" onPress={() => { void loadMates(); }} /> : null}
      </Sheet>
    );
  }
  const requests = data.connections.filter(friend => friend.status === 'pending' && !friend.outgoing);
  const alerts = alertsOf(data);
  return (
    <Sheet title="알림">
      {requests.map((friend, index) => <Request key={friend.code} friend={friend} divided={index > 0} />)}
      {alerts.map((alert, index) => <Row key={index} alert={alert} fresh={alert.time > seen} divided={index + requests.length > 0} />)}
      {requests.length + alerts.length === 0 && <Note style={{paddingBottom: 14}}>아직 알림이 없어요. 메이트가 좋아요를 누르거나 목표를 완료하면 여기에 보여요.</Note>}
    </Sheet>
  );
}

function Row({alert, fresh, divided}: {alert: Alert; fresh: boolean; divided: boolean}) {
  const router = useRouter();
  const [icon, tint, name, rest, open]: [IconName, string, string, string, (() => void)?] =
    alert.kind === 'like' ? ['heart', color.like, alert.item.name, `님이 ‘${alert.item.title}’${M.objectParticle(alert.item.title)} 좋아해요`] :
    alert.kind === 'joined' ? ['people', color.accent, alert.friend.name, '님과 메이트가 됐어요', () => { sheet.close(); router.navigate(`/mates/${alert.friend.code}`); }] :
    ['check', color.accent, alert.post.name, `님이 ‘${alert.post.title}’${M.objectParticle(alert.post.title)} 완료했어요`, () => openPost(alert.post)];
  return (
    <Pressable accessibilityRole={open ? 'button' : undefined} disabled={!open} onPress={open}
      style={[{flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 54, paddingVertical: 8}, divided && {borderTopWidth: 1, borderTopColor: color.line}]}>
      <Icon name={icon} size={18} color={tint} fill={alert.kind === 'like' ? tint : undefined} />
      <T size={14.2} style={{flex: 1, lineHeight: 20}}><T size={14.2} w={700}>{name}</T>{rest}</T>
      <T size={12} c={color.muted}>{M.ago(alert.time)}</T>
      <View style={{width: 7, height: 7, borderRadius: 4, backgroundColor: fresh ? color.badge : 'transparent'}} />
    </Pressable>
  );
}
