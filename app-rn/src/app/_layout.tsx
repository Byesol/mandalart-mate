import {useEffect} from 'react';
import {View} from 'react-native';
import {useFonts} from 'expo-font';
import {Stack} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import {StatusBar} from 'expo-status-bar';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {KeyboardProvider} from 'react-native-keyboard-controller';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {loadBoards, useBoards} from '../lib/boards.ts';
import {startCloud} from '../lib/cloud.ts';
import {startMates} from '../lib/mates.ts';
import {startSession} from '../lib/session';
import {useLiveUpdates} from '../lib/updates.ts';
import {askConflict} from '../sheets/conflict';
import {CaptureHost} from '../sheets/images';
import {IntroHost} from '../sheets/intro';
import {sheetOpen, SheetHost} from '../ui/sheet';
import {color, fonts} from '../ui/theme';
import {toast, ToastHost} from '../ui/toast';

void SplashScreen.preventAutoHideAsync();

let started = false;
async function start() {
  if (started) return;
  started = true;
  await loadBoards().catch(() => toast('저장한 목표를 불러오지 못했어요.'));
  await startSession();
  startMates();
  await startCloud(askConflict);
}

export default function RootLayout() {
  const {loaded} = useBoards();
  const [fontsReady, fontError] = useFonts({
    [fonts[500]]: require('../../assets/fonts/Pretendard-Medium.otf'),
    [fonts[600]]: require('../../assets/fonts/Pretendard-SemiBold.otf'),
    [fonts[700]]: require('../../assets/fonts/Pretendard-Bold.otf'),
    [fonts[800]]: require('../../assets/fonts/Pretendard-ExtraBold.otf')
  });
  useLiveUpdates(sheetOpen);
  const ready = loaded && (fontsReady || Boolean(fontError));
  useEffect(() => { void start(); }, []);
  useEffect(() => { if (ready) void SplashScreen.hideAsync(); }, [ready]);
  if (!ready) return null;
  return (
    <GestureHandlerRootView style={{flex: 1}}><SafeAreaProvider>
      <KeyboardProvider>
        <StatusBar style="light" />
        <View style={{flex: 1, backgroundColor: color.bg}}>
          <CaptureHost />
          <Stack screenOptions={{headerShown: false, contentStyle: {backgroundColor: color.bg}}} />
          <IntroHost />
          <SheetHost />
          <ToastHost />
        </View>
      </KeyboardProvider>
    </SafeAreaProvider></GestureHandlerRootView>
  );
}
