import {Platform} from 'react-native';
export const color = {
  bg: '#000000', surface: '#111111', raised: '#181818', sheet: '#1c1c1c', ink: '#fafafa', muted: '#c0c0c0', subtle: '#a2a2a2',
  line: '#303030', accent: '#e1fb78', accentInk: '#15180d', danger: '#ffacb7', like: '#ff5a6e', badge: '#ff5a4e',
  selected: '#f8f8ee', tileInk: '#1d2218', hairline: '#ffffff0d'
};
export const maxWidth = 610;
export const gutter = 14;

export const fonts = {500: 'Pretendard-Medium', 600: 'Pretendard-SemiBold', 700: 'Pretendard-Bold', 800: 'Pretendard-ExtraBold'} as const;
export type Weight = keyof typeof fonts;

// Android draws the line so thin that a translucent colour disappears; there it takes the text colour.
export const strike = (tint: string) => ({textDecorationLine: 'line-through', textDecorationColor: Platform.OS === 'android' ? undefined : tint}) as const;
