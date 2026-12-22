import {authorizedFetch, session} from './session';
import {jpegPrefix} from './base64.ts';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}
const offline = '서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.';

async function send(route: string, init: RequestInit, owner: string | null) {
  try {
    return await authorizedFetch(route, init, owner);
  } catch (error: any) {
    // Network failures come with English system messages; our own errors are Korean.
    throw /[가-힣]/.test(error?.message ?? '') ? error : new Error(offline);
  }
}

export async function api<T = any>(route: string, options: {body?: object; method?: string; owner?: string | null} = {}): Promise<T> {
  const {body, method = body ? 'PUT' : 'GET', owner = session.get().user} = options;
  const response = await send(route, {method, ...(body ? {headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {})}, owner);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(result.error ?? '메이트 서버에 연결하지 못했어요.', response.status);
  return result;
}

export async function apiPhoto(route: string, owner = session.get().user): Promise<string> {
  const response = await send(route, {}, owner);
  if (!response.ok) throw new ApiError('사진을 불러오지 못했어요.', response.status);
  const blob = await response.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  return jpegPrefix + dataUrl.slice(dataUrl.indexOf(',') + 1);
}
