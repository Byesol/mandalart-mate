import {useEffect} from 'react';
import {StyleSheet} from 'react-native';
import Animated, {FadeInDown, FadeOut} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {createStore, useStore} from '../lib/store.ts';
import {T} from './kit';

const store = createStore({message: '', id: 0});
export const toast = (message: string) => store.set({message, id: store.get().id + 1});

export function ToastHost() {
  const {message, id} = useStore(store);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => store.set({message: ''}), 3200);
    return () => clearTimeout(timer);
  }, [message, id]);
  if (!message) return null;
  return (
    <Animated.View key={id} entering={FadeInDown.duration(180)} exiting={FadeOut.duration(180)} pointerEvents="none"
      accessibilityLiveRegion="polite" style={[styles.toast, {bottom: insets.bottom + 76}]}>
      <T size={14.2} w={700} c="#272c18" style={{textAlign: 'center'}}>{message}</T>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {position: 'absolute', alignSelf: 'center', maxWidth: '91%', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11, backgroundColor: '#e3efad'}
});
