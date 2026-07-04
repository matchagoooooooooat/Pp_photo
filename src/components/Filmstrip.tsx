import React, { useEffect, useRef } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Image } from 'expo-image';

import { Photo } from '../types';

export const STRIP_HEIGHT = 60;
const THUMB_W = 40;
const THUMB_H = 52;
const GAP = 4;
export const ITEM = THUMB_W + GAP;

type Props = {
  photos: Photo[];
  index: number;
  width: number;
  /** Called as the user drags/taps to scrub to another photo. */
  onIndexChange: (index: number) => void;
};

/**
 * A bottom thumbnail strip mirroring the iOS Photos scrubber. The centered
 * thumbnail is the active photo; dragging the strip live-scrubs the main
 * image and tapping a thumbnail jumps straight to it.
 */
export default function Filmstrip({ photos, index, width, onIndexChange }: Props) {
  const listRef = useRef<FlatList<Photo>>(null);
  // Which index is currently centered, tracked to avoid feedback loops between
  // this strip and the main pager.
  const centeredRef = useRef(index);
  // True while we are programmatically scrolling the strip, so scroll events
  // triggered by our own scrollToOffset are ignored.
  const programmaticRef = useRef(false);

  const centerOn = (i: number, animated: boolean) => {
    programmaticRef.current = true;
    listRef.current?.scrollToOffset({ offset: i * ITEM, animated });
    setTimeout(() => {
      programmaticRef.current = false;
    }, animated ? 350 : 60);
  };

  // Center the initial photo once mounted.
  useEffect(() => {
    const t = setTimeout(() => centerOn(index, false), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Follow the main pager: when the index changes elsewhere, re-center — but
  // skip if the strip itself is already showing that index (user scrubbed it).
  useEffect(() => {
    if (index !== centeredRef.current) {
      centeredRef.current = index;
      centerOn(index, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (programmaticRef.current) {
      return;
    }
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.max(0, Math.min(photos.length - 1, Math.round(x / ITEM)));
    if (idx !== centeredRef.current) {
      centeredRef.current = idx;
      onIndexChange(idx);
    }
  };

  return (
    <View style={styles.container}>
      <FlatList
        ref={listRef}
        data={photos}
        keyExtractor={(item) => item.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        snapToInterval={ITEM}
        decelerationRate="fast"
        getItemLayout={(_, i) => ({ length: ITEM, offset: i * ITEM, index: i })}
        contentContainerStyle={{ paddingHorizontal: (width - ITEM) / 2 }}
        renderItem={({ item, index: i }) => {
          const active = i === index;
          return (
            <Pressable
              style={styles.item}
              onPress={() => {
                if (i !== centeredRef.current) {
                  centeredRef.current = i;
                }
                centerOn(i, true);
                onIndexChange(i);
              }}
            >
              <Image
                source={{ uri: item.uri }}
                style={[styles.thumb, active && styles.thumbActive]}
                contentFit="cover"
                cachePolicy="memory-disk"
                recyclingKey={item.id}
              />
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: STRIP_HEIGHT,
    justifyContent: 'center',
  },
  item: {
    width: ITEM,
    height: STRIP_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: {
    width: THUMB_W - GAP,
    height: THUMB_H,
    borderRadius: 3,
    backgroundColor: '#333',
    opacity: 0.6,
  },
  thumbActive: {
    width: THUMB_W,
    height: THUMB_H + 4,
    opacity: 1,
    borderWidth: 2,
    borderColor: 'white',
    borderRadius: 4,
  },
});
