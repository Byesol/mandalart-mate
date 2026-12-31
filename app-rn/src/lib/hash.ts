import {CryptoDigestAlgorithm, digest, getRandomBytes} from 'expo-crypto';
import {base64ToBytes, hex, toBase64Url} from './base64.ts';

const cache = new Map<string, Promise<string>>();

// SHA-256 of the JPEG bytes inside a data URL. The server stores backup photos under this hash.
export function hashPhoto(dataUrl: string): Promise<string> {
  const known = cache.get(dataUrl);
  if (known) return known;
  const bytes = base64ToBytes(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const task = digest(CryptoDigestAlgorithm.SHA256, bytes as BufferSource).then(result => hex(new Uint8Array(result)));
  cache.set(dataUrl, task);
  task.catch(() => cache.delete(dataUrl));
  return task;
}

export const newBoardKey = () =>
  Array.from(getRandomBytes(8), byte => 'abcdefghijklmnopqrstuvwxyz0123456789'[byte % 36]).join('');

export async function createPkce() {
  const verifier = toBase64Url(getRandomBytes(32));
  const bytes = Uint8Array.from(verifier, char => char.charCodeAt(0));
  const challenge = toBase64Url(new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, bytes as BufferSource)));
  return {verifier, challenge};
}
