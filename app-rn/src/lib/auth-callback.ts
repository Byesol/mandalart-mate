import {authCallback} from './config.ts';

// Accepts only the exact app callback with one well-formed code, or an error result.
export function readCallback(url: string): {code: string} | {error: true} | null {
  if (url.length > 8192 || !(url === authCallback || url.startsWith(authCallback + '?') || url.startsWith(authCallback + '#'))) return null;
  const rest = url.slice(authCallback.length);
  const [query, hash = ''] = rest.replace(/^\?/, '').split('#');
  const params = new URLSearchParams(query);
  if (params.has('error') || new URLSearchParams(hash).has('error')) return {error: true};
  const codes = params.getAll('code');
  return codes.length === 1 && /^[A-Za-z0-9_-]{43}$/.test(codes[0]) ? {code: codes[0]} : null;
}
