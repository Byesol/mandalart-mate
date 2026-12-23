import type {ReactNode} from 'react';
import {RefreshControl, ScrollView} from 'react-native';
import {color, gutter, maxWidth} from './theme';

export function Screen({children, refreshing, onRefresh, scrollEnabled}: {children: ReactNode; scrollEnabled?: boolean; refreshing?: boolean; onRefresh?: () => void}) {
  return (
    <ScrollView scrollEnabled={scrollEnabled} style={{flex: 1, backgroundColor: color.bg}} contentContainerStyle={{width: '100%', maxWidth, alignSelf: 'center', padding: gutter, paddingBottom: 28}}
      refreshControl={onRefresh && <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={color.accent} />}>
      {children}
    </ScrollView>
  );
}
