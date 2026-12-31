import {ImageManipulator, SaveFormat} from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import {jpegPrefix} from './base64.ts';

const maxSide = 1100;
const maxLength = 860_000; // The server accepts data URLs up to 900,000 characters.

async function compress(uri: string): Promise<string> {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const long = Math.max(original.width, original.height);
  const image = long <= maxSide ? original :
    await ImageManipulator.manipulate(original).resize(original.width >= original.height ? {width: maxSide} : {height: maxSide}).renderAsync();
  let photo = '';
  for (const quality of [0.77, 0.59, 0.4]) {
    const result = await image.saveAsync({format: SaveFormat.JPEG, compress: quality, base64: true});
    photo = jpegPrefix + (result.base64 ?? '').replace(/\s/g, '');
    if (photo.length <= maxLength) break;
  }
  if (photo.length <= jpegPrefix.length || photo.length > maxLength) throw new Error('사진을 열 수 없어요. 다른 사진을 선택해 주세요.');
  return photo;
}

// Null when the user cancels.
export async function choosePhoto(source: 'camera' | 'library'): Promise<string | null> {
  if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
    throw new Error('설정에서 카메라 접근을 허용해 주세요.');
  }
  const options: ImagePicker.ImagePickerOptions = {mediaTypes: ['images'], quality: 1};
  const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.[0]) return null;
  try {
    return await compress(result.assets[0].uri);
  } catch {
    throw new Error('사진을 열 수 없어요. 다른 사진을 선택해 주세요.');
  }
}
