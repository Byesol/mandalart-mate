// Small building blocks used by every screen and sheet.
import type {ReactNode} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import type {StyleProp, TextProps, TextStyle, ViewStyle} from 'react-native';
import {Icon} from './icon';
import type {IconName} from './icon';
import {color, fonts} from './theme';
import type {Weight} from './theme';

type TProps = TextProps & {size?: number; w?: Weight; c?: string; tight?: number; style?: StyleProp<TextStyle>};
export function T({size = 15, w = 500, c = color.ink, tight = 0.02, style, ...rest}: TProps) {
  return <Text maxFontSizeMultiplier={1.3} lineBreakStrategyIOS="hangul-word" textBreakStrategy="balanced" {...rest}
    style={[{fontFamily: fonts[w], fontSize: size, color: c, letterSpacing: -size * tight}, style]} />;
}
export const Title = (props: TProps) => <T size={25} w={800} tight={0.055} accessibilityRole="header" {...props} />;

type ButtonProps = {label: string; onPress: () => void; icon?: IconName; kind?: 'primary' | 'secondary' | 'danger'; disabled?: boolean;
  left?: boolean; style?: StyleProp<ViewStyle>};
export function Button({label, onPress, icon, kind = 'secondary', disabled, left, style}: ButtonProps) {
  const ink = kind === 'primary' ? color.accentInk : kind === 'danger' ? color.danger : color.ink;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{disabled: Boolean(disabled)}} disabled={disabled} onPress={onPress}
      style={({pressed}) => [styles.button, kind === 'primary' && styles.primary, left && {justifyContent: 'flex-start'},
        (pressed || disabled) && {opacity: disabled ? 0.48 : 0.7}, style]}>
      {icon && <Icon name={icon} size={17} color={ink} />}
      <T size={14.5} w={700} c={ink}>{label}</T>
    </Pressable>
  );
}

export function TextLink({label, onPress, icon, c = color.muted, size = 13.8}:
  {label: string; onPress: () => void; icon?: IconName; c?: string; size?: number}) {
  return (
    <Pressable accessibilityRole="button" hitSlop={8} onPress={onPress} style={({pressed}) => [styles.link, pressed && {opacity: 0.6}]}>
      <T size={size} w={700} c={c}>{label}</T>
      {icon && <Icon name={icon} size={16} color={c} />}
    </Pressable>
  );
}

export function IconButton({icon, label, onPress}: {icon: IconName; label: string; onPress: () => void}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({pressed}) => [styles.iconButton, pressed && {opacity: 0.6}]}>
      <Icon name={icon} />
    </Pressable>
  );
}

// One choice in a menu sheet: an icon on a soft square with its name below.
export function Tile({icon, label, tint = color.ink, disabled, onPress}: {icon: IconName; label: string; tint?: string; disabled?: boolean; onPress: () => void}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled: Boolean(disabled)}} disabled={disabled} onPress={onPress}
      style={({pressed}) => [styles.tile, (pressed || disabled) && {opacity: disabled ? 0.4 : 0.65}]}>
      <Icon name={icon} size={21} color={tint} />
      <T size={13} w={600} c={tint === color.danger ? tint : color.ink} numberOfLines={1}>{label}</T>
    </Pressable>
  );
}
export const Tiles = ({children}: {children: ReactNode}) => <View style={styles.tiles}>{children}</View>;

export const Panel = ({children, style}: {children: ReactNode; style?: StyleProp<ViewStyle>}) => <View style={[styles.panel, style]}>{children}</View>;
export const Note = ({children, style}: {children: ReactNode; style?: StyleProp<TextStyle>}) =>
  <T size={14} c={color.muted} style={[{lineHeight: 22}, style]}>{children}</T>;
export const ErrorText = ({children}: {children: string}) => (children ?
  <T size={14} c={color.danger} accessibilityRole="alert" style={{lineHeight: 21, marginVertical: 6}}>{children}</T> : null);

export function Progress({percent, height = 6}: {percent: number; height?: number}) {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="실행 목표 진행률" accessibilityValue={{min: 0, max: 100, now: percent}}
      style={{height, borderRadius: 9, backgroundColor: '#2b2b2b', overflow: 'hidden'}}>
      <View style={{width: `${percent}%`, height, borderRadius: 9, backgroundColor: color.accent}} />
    </View>
  );
}

export function CheckLine({checked, onChange, label, detail, style}:
  {checked: boolean; onChange: (next: boolean) => void; label: string; detail?: string; style?: StyleProp<ViewStyle>}) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{checked}} accessibilityLabel={[label, detail].filter(Boolean).join(', ')}
      onPress={() => onChange(!checked)} style={[styles.checkLine, style]}>
      <View style={[styles.checkBox, checked && {backgroundColor: color.accent, borderColor: color.accent}]}>
        {checked && <Icon name="check" size={14} color={color.accentInk} stroke={3} />}
      </View>
      <T size={14.7} style={{flex: 1}}>{label}</T>
      {detail ? <T size={12.5} c={color.muted} numberOfLines={1} style={{maxWidth: '40%'}}>{detail}</T> : null}
    </Pressable>
  );
}

export function Pills({items, selected, onSelect}: {items: {key: string; title: string}[]; selected: string; onSelect: (key: string) => void}) {
  return (
    <>{items.map(item => {
      const on = item.key === selected;
      return (
        <Pressable key={item.key} accessibilityRole="button" accessibilityState={{selected: on}} hitSlop={{top: 4, bottom: 4}}
          onPress={() => onSelect(item.key)} style={[styles.pill, on && {backgroundColor: color.selected, borderColor: color.selected}]}>
          <T size={14} w={700} c={on ? '#121212' : color.muted} numberOfLines={1}>{item.title}</T>
        </Pressable>
      );
    })}</>
  );
}

const styles = StyleSheet.create({
  button: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 46, paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 11, borderWidth: 1, borderColor: '#353535', backgroundColor: color.raised},
  primary: {backgroundColor: color.accent, borderColor: color.accent},
  tiles: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  tile: {flexGrow: 1, flexBasis: '30%', minHeight: 72, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 4, borderRadius: 14, backgroundColor: '#282828'},
  link: {flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 40},
  iconButton: {width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: color.line, backgroundColor: color.raised,
    alignItems: 'center', justifyContent: 'center'},
  panel: {backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, borderRadius: 14, padding: 14},
  checkLine: {flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 6},
  // Not quite transparent: Android drops the rounded corners when a background is added later.
  checkBox: {backgroundColor: '#00000001', width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: '#6a6a6a', alignItems: 'center', justifyContent: 'center'},
  pill: {backgroundColor: '#00000001', minHeight: 38, maxWidth: 240, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: color.line}
});
