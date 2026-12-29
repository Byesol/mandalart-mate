// One bottom sheet for the whole app. It rides on the keyboard frame by frame, so both move together.
import {useEffect, useState} from 'react';
import type {ReactNode} from 'react';
import {AccessibilityInfo, BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, useWindowDimensions, View} from 'react-native';
import {useReanimatedKeyboardAnimation} from 'react-native-keyboard-controller';
import Animated, {Easing, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {scheduleOnRN} from 'react-native-worklets';
import {createStore, useStore} from '../lib/store.ts';
import {IconButton, T} from './kit';
import {color} from './theme';
import {toast} from './toast';

type State = {node: ReactNode; id: number; open: boolean; locked: boolean};
const store = createStore<State>({node: null, id: 0, open: false, locked: false});
let closed: (() => void) | undefined;

export const sheet = {
  // Opening while another sheet is up replaces its content in place.
  open(node: ReactNode, onClose?: () => void) {
    const previous = closed;
    closed = onClose;
    previous?.();
    toast('');
    store.set({node, id: store.get().id + 1, open: true, locked: false});
  },
  close() {
    if (!store.get().open) return;
    Keyboard.dismiss();
    store.set({open: false, locked: false});
    const callback = closed;
    closed = undefined;
    callback?.();
  },
  // While something is being saved, tapping outside must not discard it.
  lock(locked: boolean) { store.set({locked}); },
  dismiss() { if (!store.get().locked) sheet.close(); }
};

export const sheetOpen = () => store.get().open;
export const useSheetOpen = () => useStore(store).open;

export function SheetHost() {
  const {node, id, open} = useStore(store);
  const insets = useSafeAreaInsets();
  const {height: windowHeight} = useWindowDimensions();
  const keyboard = useReanimatedKeyboardAnimation();
  const shown = useSharedValue(0);
  const panelHeight = useSharedValue(windowHeight);
  const [mounted, setMounted] = useState(false);

  function finishClosing() {
    if (store.get().open) return; // opened again meanwhile
    setMounted(false);
    store.set({node: null});
  }

  useEffect(() => {
    if (!open && !mounted) return;
    if (open) setMounted(true);
    shown.value = withTiming(open ? 1 : 0, {duration: open ? 280 : 200, easing: Easing.out(Easing.cubic)}, done => {
      if (done && !open) scheduleOnRN(finishClosing);
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { sheet.dismiss(); return true; });
    return () => back.remove();
  }, [open]);

  const top = insets.top + 12;
  const panelStyle = useAnimatedStyle(() => ({
    maxHeight: windowHeight - top + keyboard.height.value,
    transform: [{translateY: keyboard.height.value + (1 - shown.value) * panelHeight.value}]
  }));
  const paddingStyle = useAnimatedStyle(() => ({paddingBottom: 14 + insets.bottom * (1 - keyboard.progress.value)}));
  const backdropStyle = useAnimatedStyle(() => ({opacity: shown.value}));

  if (!mounted && !open) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View style={[StyleSheet.absoluteFill, {backgroundColor: '#030306bc'}, backdropStyle]}>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" style={StyleSheet.absoluteFill} onPress={sheet.dismiss} />
      </Animated.View>
      <Animated.View accessibilityViewIsModal onLayout={event => { panelHeight.value = event.nativeEvent.layout.height; }} style={[styles.panel, panelStyle]}>
        <Animated.View key={id} style={[{flexShrink: 1}, paddingStyle]}>{node}</Animated.View>
      </Animated.View>
    </View>
  );
}

export function Sheet({title, subtitle, children, footer}: {title: string; subtitle?: string; children?: ReactNode; footer?: ReactNode}) {
  useEffect(() => { AccessibilityInfo.announceForAccessibility(title); }, [title]);
  return (
    <>
      <View style={styles.head}>
        <View style={{flex: 1, paddingTop: 4}}>
          <T size={20.5} w={800} tight={0.05} accessibilityRole="header">{title}</T>
          {subtitle ? <T size={14} c={color.muted} style={{marginTop: 5, lineHeight: 20}}>{subtitle}</T> : null}
        </View>
        <IconButton icon="x" label="닫기" onPress={sheet.dismiss} />
      </View>
      {children ? (
        <ScrollView style={{flexGrow: 0, flexShrink: 1}} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" bounces={false}>
          {children}
        </ScrollView>
      ) : null}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </>
  );
}

const styles = StyleSheet.create({
  panel: {position: 'absolute', bottom: 0, alignSelf: 'center', width: '100%', maxWidth: 500, backgroundColor: color.sheet,
    borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderBottomWidth: 0, borderColor: color.line, overflow: 'hidden'},
  head: {flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 16, paddingTop: 15, paddingBottom: 10},
  body: {paddingHorizontal: 16, paddingBottom: 6},
  footer: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginHorizontal: 16, paddingTop: 12, marginTop: 6,
    borderTopWidth: 1, borderTopColor: color.line}
});
