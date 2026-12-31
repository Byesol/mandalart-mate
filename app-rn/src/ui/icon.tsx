import {memo} from 'react';
import Svg, {Circle, Path, Rect} from 'react-native-svg';
import {color as colors} from './theme';

type Shape = string | {c: [number, number, number]} | {r: [number, number, number, number, number]};
const shapes = {
  grid: [{r: [3, 3, 7, 7, 1.4]}, {r: [14, 3, 7, 7, 1.4]}, {r: [3, 14, 7, 7, 1.4]}, {r: [14, 14, 7, 7, 1.4]}],
  check: ['m5 12 4 4L19 6'],
  checkCircle: [{c: [12, 12, 9]}, 'm8 12 2.6 2.6 5.4-5.4'],
  share: [{c: [18, 5, 3]}, {c: [6, 12, 3]}, {c: [18, 19, 3]}, 'm8.7 10.5 6.6-4m-6.6 7 6.6 4'],
  image: [{r: [3, 4, 18, 16, 2]}, {c: [8.5, 9, 1.3]}, 'm4 17 4.5-4 3 2.5 3.5-4 5 5'],
  camera: [{r: [3, 7, 18, 13, 2]}, 'M8 7l1.5-3h5L16 7', {c: [12, 13.5, 3.5]}],
  plus: ['M12 5v14M5 12h14'],
  bell: ['M6 9.500a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4s2-1.500 2-6.500Z', 'M10 19.500a2.200 2.200 0 0 0 4 0'],
  target: [{c: [12, 12, 9]}, {c: [12, 12, 5]}, {c: [12, 12, 1]}],
  x: ['m6 6 12 12M6 18 18 6'],
  edit: ['m14 6 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z'],
  list: [{r: [3, 4, 18, 16, 2]}, 'M7 9h.01M7 15h.01M10 9h7m-7 6h7'],
  people: [{c: [9, 8, 3]}, 'M3 19v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m1-14a3 3 0 0 1 0 6m2 2a4 4 0 0 1 3 4v2'],
  heart: ['M20.4 8.5c0 4.3-8.4 9.8-8.4 9.8s-8.4-5.5-8.4-9.8a4.4 4.4 0 0 1 8.4-1.7 4.4 4.4 0 0 1 8.4 1.7Z'],
  chevron: ['m9 6 6 6-6 6'],
  back: ['m15 6-6 6 6 6'],
  mail: [{r: [3, 5, 18, 14, 2]}, 'm3 7 9 6 9-6'],
  doc: ['M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Z', 'M14 3v6h6M8 13h8M8 17h5'],
  shield: ['M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z'],
  trash: ['M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5'],
  eye: ['M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z', {c: [12, 12, 2.8]}],
  eyeOff: ['M4 4l16 16M9.5 5.8A9 9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.7M6.2 7.5A17 17 0 0 0 2.5 12S6 18.5 12 18.5c1.5 0 2.9-.4 4.1-1M10 10a2.8 2.8 0 0 0 4 4'],
  palette: ['M12 3a9 9 0 0 0 0 18c1.4 0 2-1 1.6-2.2-.5-1.5.4-2.8 2-2.8H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10Z', {c: [7.8, 11, 0.9]}, {c: [11, 7.3, 0.9]}, {c: [15.8, 8.6, 0.9]}],
  swap: ['M4 8.500h14m-4-4 4 4-4 4M20 15.500H6m4-4-4 4 4 4'],
  download: ['M12 4v11m-4-4 4 4 4-4M5 17v3h14v-3'],
  settings: [{c: [12, 12, 3]}, 'M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z'],
} satisfies Record<string, Shape[]>;
export type IconName = keyof typeof shapes;

export const Icon = memo(function Icon({name, size = 20, color = colors.ink, fill = 'none', stroke = 1.8}:
  {name: IconName; size?: number; color?: string; fill?: string; stroke?: number}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      {(shapes[name] as Shape[]).map((shape, index) => typeof shape === 'string' ? <Path key={index} d={shape} /> :
        'c' in shape ? <Circle key={index} cx={shape.c[0]} cy={shape.c[1]} r={shape.c[2]} /> :
          <Rect key={index} x={shape.r[0]} y={shape.r[1]} width={shape.r[2]} height={shape.r[3]} rx={shape.r[4]} />)}
    </Svg>
  );
});
