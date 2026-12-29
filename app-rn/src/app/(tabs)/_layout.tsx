import {useEffect} from 'react';
import {Tabs, usePathname, useRouter} from 'expo-router';
import {Pressable, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useMates, useUnread} from '../../lib/mates.ts';
import {openAlerts} from '../../sheets/alerts';
import {openHandle} from '../../sheets/mates';
import {openSettings} from '../../sheets/settings';
import {Icon} from '../../ui/icon';
import type {IconName} from '../../ui/icon';
import {IconButton, T} from '../../ui/kit';
import {useSheetOpen} from '../../ui/sheet';
import {color, maxWidth} from '../../ui/theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {getBoards} from '../../lib/boards.ts';
import {populatedGoals} from '../../lib/model.ts';
import {session} from '../../lib/session';
import {openIntro} from '../../sheets/intro';
import {openStart} from '../../sheets/start';
import {cloudStatus} from '../../lib/cloud.ts';
import {useStore} from '../../lib/store.ts';

const tabs: {name: string; path: '/' | '/areas' | '/mates'; icon: IconName; label: string}[] = [
  {name: 'index', path: '/', icon: 'grid', label: '홈'},
  {name: 'areas', path: '/areas', icon: 'list', label: '목표 영역'},
  {name: 'mates', path: '/mates', icon: 'people', label: '메이트'}
];

export default function TabsLayout() {
  return (
    <View style={{flex: 1, backgroundColor: color.bg}}>
      <FirstStart />
      <HandlePrompt />
      <TopBar />
      <Tabs tabBar={() => <TabBar />} screenOptions={{headerShown: false, sceneStyle: {backgroundColor: color.bg}}}>
        {tabs.map(tab => <Tabs.Screen key={tab.name} name={tab.name} />)}
      </Tabs>
    </View>
  );
}

// Explains mandalarts, then shows the examples. Once, on a new phone with nothing on it. A signed-in user's boards may still be on their way from the cloud.
const startKey = 'mandalart-mate-start-seen';
function FirstStart() {
  const {ready, user} = useStore(session);
  useEffect(() => {
    if (!ready || user) return;
    void AsyncStorage.getItem(startKey).then(seen => {
      if (seen) return;
      void AsyncStorage.setItem(startKey, '1');
      const {boards} = getBoards();
      if (boards.length === 1 && !populatedGoals(boards[0]).length) openIntro(() => openStart(true));
    }).catch(() => {});
  }, [ready, user]);
  return null;
}

// Asks for an id once after signing in, when no other sheet (such as the cloud conflict question) is in the way.
let asked = '';
function HandlePrompt() {
  const {data} = useMates();
  const {running} = useStore(cloudStatus);
  const open = useSheetOpen();
  // The mates tab shows the same form in place.
  const busy = usePathname().startsWith('/mates') || open;
  const code = data && !data.profile.handle ? data.profile.code : '';
  useEffect(() => {
    if (!code || code === asked || running || busy) return;
    asked = code;
    openHandle(data!.profile);
  }, [code, running, busy]);
  return null;
}

function TopBar() {
  const insets = useSafeAreaInsets();
  const unread = useUnread();
  return (
    <View style={{paddingTop: insets.top, borderBottomWidth: 1, borderBottomColor: '#262626', backgroundColor: color.bg}}>
      <View style={styles.bar}>
        <View style={styles.logo} accessible={false}>
          <View style={styles.dot} /><View style={[styles.dot, {borderTopRightRadius: 5}]} />
          <View style={[styles.dot, {opacity: 0.58}]} /><View style={styles.dot} />
        </View>
        <T size={15.5} w={800} tight={0.045} style={{flex: 1}}>만다메</T>
        <View>
          <IconButton icon="bell" label={'알림' + (unread ? `, 새 알림 ${unread}개` : '')} onPress={openAlerts} />
          {unread > 0 && <View pointerEvents="none" style={styles.badge}><T allowFontScaling={false} size={10.2} w={800} c="#fff">{unread > 9 ? '9+' : unread}</T></View>}
        </View>
        <IconButton icon="settings" label="설정" onPress={openSettings} />
      </View>
    </View>
  );
}

function TabBar() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const path = usePathname();
  return (
    <View accessibilityRole="tablist" style={[styles.tabs, {paddingBottom: insets.bottom + 4}]}>
      {tabs.map(tab => {
        const on = tab.path === '/' ? path === '/' : path.startsWith(tab.path);
        return (
          <Pressable key={tab.name} accessibilityRole="tab" accessibilityState={{selected: on}}
            accessibilityLabel={tab.label} onPress={() => router.navigate(tab.path)} style={styles.tab}>
            <View style={[styles.tabIcon, on && {backgroundColor: color.selected}]}>
              <Icon name={tab.icon} size={18} color={on ? '#121212' : color.muted} />
            </View>
            <T size={12} w={700} c={on ? color.ink : color.muted} maxFontSizeMultiplier={1.15}>{tab.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 58, paddingHorizontal: 16, width: '100%', maxWidth: maxWidth + 28, alignSelf: 'center'},
  logo: {width: 33, height: 33, borderRadius: 10, backgroundColor: color.accent, flexDirection: 'row', flexWrap: 'wrap', gap: 3, padding: 9},
  dot: {width: 6, height: 6, borderRadius: 2, backgroundColor: '#121212'},
  tabs: {flexDirection: 'row', paddingTop: 5, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.bg},
  tab: {flex: 1, minHeight: 53, alignItems: 'center', justifyContent: 'center', gap: 3},
  // Android drops the rounded corners when a background is added later, so there is always one.
  tabIcon: {width: 38, height: 26, borderRadius: 7, backgroundColor: color.bg, alignItems: 'center', justifyContent: 'center'},
  badge: {position: 'absolute', top: -5, right: -5, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, borderWidth: 1.5, borderColor: '#000',
    alignItems: 'center', justifyContent: 'center', backgroundColor: color.badge}
});
