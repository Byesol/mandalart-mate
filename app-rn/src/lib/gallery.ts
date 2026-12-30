// Puts a picture straight into the phone's photos. Apps from before 1.2.2 have no part for this and only share.
import {requireOptionalNativeModule} from 'expo';
import {Platform} from 'react-native';

export const canSave = Platform.OS !== 'web' && Boolean(requireOptionalNativeModule('ExpoMediaLibraryNext'));
const album = '만다메';
const android = Platform.OS === 'android';
export const saveLabel = android ? '갤러리에 저장' : '사진 앱에 저장';
export const savedText = android ? `갤러리의 '${album}' 앨범에 저장했어요.` : '사진 앱에 저장했어요.';

// False when the person does not allow it.
export async function saveToGallery(uri: string): Promise<boolean> {
  // Loaded only here: importing it at the top would stop an older app from opening
  const {Album, Asset, requestPermissionsAsync} = require('expo-media-library') as typeof import('expo-media-library');
  // From Android 11 an app may add its own pictures without asking
  if (!(android && Number(Platform.Version) >= 30) && !(await requestPermissionsAsync(true)).granted) return false;
  if (android) await Album.create(album, [uri]);
  else await Asset.create(uri); // an album would need permission to see every photo
  return true;
}
