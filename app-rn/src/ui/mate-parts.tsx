import {memo} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import * as M from '../lib/model.ts';
import {boardFromPosts, recency} from '../lib/social.ts';
import type {Post} from '../lib/social.ts';
import {LikeButton, MatePhoto, openPost} from '../sheets/mates';
import {T} from './kit';
import {color} from './theme';

export const Avatar = ({name, tint = 4, size = 36}: {name: string; tint?: number; size?: number}) => (
  <View style={{width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: M.palettes[tint]?.[0]}}>
    <T allowFontScaling={false} size={size * 0.42} w={800} c="#24271b">{Array.from(name.trim())[0] || 'M'}</T>
  </View>
);

const nine = [0, 1, 2, 3, 4, 5, 6, 7, 8];
export const MiniBoard = memo(function MiniBoard({posts, theme}: {posts: Post[]; theme?: string}) {
  const board = boardFromPosts(posts, theme);
  const palettes = M.colorsOf(board);
  return (
    <View style={styles.mini} importantForAccessibility="no-hide-descendants">
      {[0, 3, 6].map(row => (
        <View key={row} style={styles.blockRow}>
          {[row, row + 1, row + 2].map(block => (
            <View key={block} style={styles.block}>
              {[0, 3, 6].map(line => (
                <View key={line} style={styles.cellRow}>
                  {nine.slice(line, line + 3).map(position => {
                    const {goal} = M.boardCell(board, block, position);
                    const tile = palettes[block === 4 ? position : block][0];
                    return <View key={position} style={[styles.cell, M.filled(goal) && {backgroundColor: tile}]}>
                      {goal.doneAt ? <View style={styles.shade} /> : null}
                    </View>;
                  })}
                </View>
              ))}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
});

export function Feed({posts, showName, multiBoard}: {posts: Post[]; showName?: boolean; multiBoard: (code: string) => boolean}) {
  return (
    <View style={styles.feed}>
      {posts.map((post, index) => {
        const place = multiBoard(post.code) && post.board ? post.board : post.area;
        return (
          <View key={post.code + post.id} style={[{flexDirection: 'row', alignItems: 'center'}, index > 0 && styles.divided]}>
            <Pressable accessibilityRole="button" onPress={() => openPost(post)} style={({pressed}) => [styles.post, pressed && {opacity: 0.6}]}>
              <Avatar name={post.name} tint={post.tint} size={32} />
              <View style={{flex: 1, gap: 2}}>
                <T size={14.9} w={700} numberOfLines={1}>{post.title}</T>
                <T size={12.2} c={color.muted} numberOfLines={1}>
                  {[showName ? post.name : '', post.doneAt ? '완료' : '진행 중', place, M.shortDate(recency(post))].filter(Boolean).join(' · ')}
                </T>
              </View>
              {post.hasPhoto ? <MatePhoto post={post} style={{width: 40, height: 40, borderRadius: 8}} /> : null}
            </Pressable>
            <LikeButton post={post} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  mini: {aspectRatio: 1, padding: 5, gap: 3, borderRadius: 9, backgroundColor: '#0b0b0b'},
  blockRow: {flex: 1, flexDirection: 'row', gap: 3},
  block: {flex: 1, gap: 1.5},
  cellRow: {flex: 1, flexDirection: 'row', gap: 1.5},
  cell: {flex: 1, borderRadius: 2, backgroundColor: '#242424', overflow: 'hidden'},
  shade: {flex: 1, backgroundColor: '#00000038'},
  feed: {borderWidth: 1, borderColor: color.line, borderRadius: 13, backgroundColor: color.surface, overflow: 'hidden'},
  divided: {borderTopWidth: 1, borderTopColor: color.hairline},
  post: {flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58, paddingLeft: 12, paddingVertical: 8}
});
