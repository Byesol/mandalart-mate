import AsyncStorage from '@react-native-async-storage/async-storage';
import {AppState} from 'react-native';
import {api, apiPhoto} from './api.ts';
import {getBoards, onBoardsChanged, replaceBoards} from './boards.ts';
import {createCloud} from './cloud-core.ts';
import type {CloudStatus} from './cloud-core.ts';
import {hashPhoto, newBoardKey} from './hash.ts';
import {session} from './session';
import {createStore} from './store.ts';
import {toast} from '../ui/toast';

const metaKey = 'mandalart-mate-cloud-v1';
export const cloudStatus = createStore<CloudStatus>({running: false, failed: false, dirty: false, syncedAt: null});

export function startCloud(askConflict: (switched: boolean) => Promise<'remote' | 'device' | null>) {
  onBoardsChanged((_previous, _next, fromCloud) => { if (!fromCloud) cloud.changed(); });
  AppState.addEventListener('change', state => { if (state === 'active') void cloud.sync(); });
  let user = session.get().user;
  session.subscribe(() => {
    if (session.get().user === user) return;
    user = session.get().user;
    cloud.status();
    void cloud.sync();
  });
  ask = askConflict;
  return cloud.start();
}

let ask: (switched: boolean) => Promise<'remote' | 'device' | null> = async () => null;
export const cloud = createCloud({
  user: () => session.get().user,
  call: (route, body) => api(route, {body}),
  photo: async hash => {
    try {
      return await apiPhoto('backupphoto?hash=' + hash);
    } catch (error: any) {
      if (error.status === 404) return null;
      throw error;
    }
  },
  hash: hashPhoto,
  newKey: newBoardKey,
  boards: getBoards,
  replaceBoards,
  readMeta: async () => {
    try { return JSON.parse(await AsyncStorage.getItem(metaKey) ?? '{}'); } catch { return {}; }
  },
  writeMeta: meta => { AsyncStorage.setItem(metaKey, JSON.stringify(meta)).catch(() => {}); },
  askConflict: switched => ask(switched),
  notify: toast,
  onStatus: status => cloudStatus.set(status)
});
