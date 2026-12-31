// Boards on this device: one small JSON file plus one file per photo, so a tap never rewrites every photo.
import {Directory, File, Paths} from 'expo-file-system';
import {hashPhoto} from './hash.ts';
import {mapPhotos, photosOf} from './model.ts';
import type {Collection} from './model.ts';

const folder = () => new Directory(Paths.document, 'mandalart');
const photoFolder = () => new Directory(folder(), 'photos');
const boardsFile = () => new File(folder(), 'boards.json');
const prefix = 'file:';
let stored = new Set<string>();

export async function readCollection(): Promise<unknown> {
  photoFolder().create({intermediates: true, idempotent: true});
  const file = boardsFile();
  if (!file.exists) return null;
  const text = await file.text();
  try {
    const saved = JSON.parse(text) as Collection;
    const photos = new Map<string, string>();
    for (const name of photosOf(saved.boards)) {
      const photo = new File(photoFolder(), name.slice(prefix.length) + '.txt');
      if (name.startsWith(prefix) && photo.exists) photos.set(name, await photo.text());
    }
    stored = new Set([...photos.keys()].map(name => name.slice(prefix.length)));
    for (const item of photoFolder().list()) {
      if (item instanceof File && !stored.has(item.name.replace('.txt', ''))) item.delete();
    }
    return {...saved, boards: mapPhotos(saved.boards, name => photos.get(name) ?? null)};
  } catch (error) {
    // Keep the unreadable file for recovery instead of letting the next save replace it.
    await file.copy(new File(folder(), 'boards-unreadable.json'), {overwrite: true});
    throw error;
  }
}

export async function writeCollection(collection: Collection): Promise<void> {
  const names = new Map<string, string>();
  for (const photo of photosOf(collection.boards)) {
    const hash = await hashPhoto(photo);
    if (!stored.has(hash)) {
      await new File(photoFolder(), hash + '.txt').write(photo);
      stored.add(hash);
    }
    names.set(photo, prefix + hash);
  }
  const draft = new File(folder(), 'boards.tmp');
  await draft.write(JSON.stringify({...collection, boards: mapPhotos(collection.boards, photo => names.get(photo)!)}));
  await draft.move(boardsFile(), {overwrite: true});
}
