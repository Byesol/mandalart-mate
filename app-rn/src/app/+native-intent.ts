// The login callback is a link into the app. lib/session.ts finishes the sign-in; the router only needs to show a real screen.
export function redirectSystemPath({path}: {path: string; initial: boolean}) {
  return path.includes('auth/callback') ? '/mates' : path;
}
