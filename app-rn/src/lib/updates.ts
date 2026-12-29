// Live updates arrive while the app runs and take effect when it starts again. Phones keep apps open for days,
// so coming back after a while also counts as a start, unless something is open on the screen.
import {useEffect} from 'react';
import {AppState} from 'react-native';
import * as Updates from 'expo-updates';

const away = 10 * 60 * 1000;
export function useLiveUpdates(busy: () => boolean) {
  useEffect(() => {
    if (!Updates.isEnabled) return;
    let left = 0;
    const listener = AppState.addEventListener('change', state => {
      if (state === 'background') left = Date.now();
      if (state !== 'active' || !left) return;
      const long = Date.now() - left > away;
      left = 0;
      if (long) void refresh(busy).catch(() => {}); // offline: the next time will do
    });
    return () => listener.remove();
  }, []);
}
async function refresh(busy: () => boolean) {
  const since = Date.now();
  const {isAvailable} = await Updates.checkForUpdateAsync();
  if (isAvailable) await Updates.fetchUpdateAsync();
  // Not once the person has begun doing something
  if (Updates.latestContext.isUpdatePending && !busy() && Date.now() - since < 2500) await Updates.reloadAsync();
}
