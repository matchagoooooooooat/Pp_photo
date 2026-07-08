import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  ListRenderItemInfo,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLibrary } from '../context/LibraryContext';
import { Photo } from '../types';
import TagEditor from './TagEditor';
import ZoomablePhoto from './ZoomablePhoto';
import Filmstrip from './Filmstrip';
import CropModal from './CropModal';

const DISMISS_THRESHOLD = 140;

type Props = {
  photos: Photo[];
  initialIndex: number;
  onClose: () => void;
};

export default function PhotoViewer({ photos, initialIndex, onClose }: Props) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { getMeta, toggleFavorite, removePhoto, refresh } = useLibrary();

  const listRef = useRef<FlatList<Photo>>(null);
  const [index, setIndex] = useState(initialIndex);
  const [zoomed, setZoomed] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [tagEditorOpen, setTagEditorOpen] = useState(false);
  const [cropOpen, setCropOpen] = useState(false);

  const translateY = useSharedValue(0);
  const chrome = useSharedValue(1);

  useEffect(() => {
    chrome.value = withTiming(chromeVisible ? 1 : 0, { duration: 180 });
  }, [chrome, chromeVisible]);

  const current = photos[index];

  const toggleChrome = useCallback(() => {
    setChromeVisible((v) => !v);
  }, []);

  const onMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const next = Math.round(event.nativeEvent.contentOffset.x / width);
      if (next !== index) {
        setIndex(next);
        setZoomed(false);
        void Haptics.selectionAsync();
      }
    },
    [index, width]
  );

  // Jump to a photo when the user scrubs the bottom filmstrip.
  const goToIndex = useCallback(
    (next: number) => {
      if (next < 0 || next >= photos.length) {
        return;
      }
      listRef.current?.scrollToOffset({ offset: next * width, animated: false });
      if (next !== index) {
        setIndex(next);
        setZoomed(false);
      }
    },
    [index, photos.length, width]
  );

  const dismissGesture = Gesture.Pan()
    .enabled(!zoomed)
    .activeOffsetY(16)
    .failOffsetX([-18, 18])
    .onUpdate((event) => {
      translateY.value = Math.max(0, event.translationY);
    })
    .onEnd((event) => {
      if (event.translationY > DISMISS_THRESHOLD) {
        runOnJS(onClose)();
      } else {
        translateY.value = withTiming(0);
      }
    });

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateY.value, [0, 300], [1, 0.3], 'clamp'),
  }));

  const chromeStyle = useAnimatedStyle(() => ({
    opacity: chrome.value,
  }));

  const renderItem = useCallback(
    ({ item, index: i }: ListRenderItemInfo<Photo>) => (
      <ZoomablePhoto
        uri={item.uri}
        active={i === index}
        onZoomChange={setZoomed}
        onSingleTap={toggleChrome}
      />
    ),
    [index, toggleChrome]
  );

  const onDelete = useCallback(() => {
    if (!current) {
      return;
    }
    Alert.alert('刪除照片', '確定要從這個 App 移除這張照片嗎？（不影響系統相簿）', [
      { text: '取消', style: 'cancel' },
      {
        text: '刪除',
        style: 'destructive',
        onPress: async () => {
          const wasLast = photos.length <= 1;
          await removePhoto(current);
          if (wasLast) {
            onClose();
          } else {
            setIndex((prev) => Math.max(0, Math.min(prev, photos.length - 2)));
          }
        },
      },
    ]);
  }, [current, onClose, photos.length, removePhoto]);

  if (!current) {
    return null;
  }

  const meta = getMeta(current.id);

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <ExpoStatusBar style="light" hidden={!chromeVisible} animated />
      <View style={styles.root}>
        <Animated.View style={[styles.absoluteFill, styles.backdrop, backdropStyle]} />

        <GestureDetector gesture={dismissGesture}>
          <Animated.View style={[styles.flex, containerStyle]}>
            <FlatList
              ref={listRef}
              data={photos}
              keyExtractor={(item) => item.id}
              renderItem={renderItem}
              horizontal
              pagingEnabled
              scrollEnabled={!zoomed}
              showsHorizontalScrollIndicator={false}
              initialScrollIndex={initialIndex}
              getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
              onMomentumScrollEnd={onMomentumEnd}
              windowSize={3}
              maxToRenderPerBatch={3}
              removeClippedSubviews
            />
          </Animated.View>
        </GestureDetector>

        {/* Top bar */}
        <Animated.View
          pointerEvents={chromeVisible ? 'auto' : 'none'}
          style={[styles.topBar, { paddingTop: insets.top + 8 }, chromeStyle]}
        >
          <Pressable hitSlop={12} onPress={onClose} style={styles.iconButton}>
            <Text style={styles.closeIcon}>✕</Text>
          </Pressable>
          <Text style={styles.counter}>
            {index + 1} / {photos.length}
          </Text>
          <View style={styles.iconButton} />
        </Animated.View>

        {/* Bottom chrome: filmstrip + toolbar */}
        <Animated.View
          pointerEvents={chromeVisible ? 'auto' : 'none'}
          style={[styles.bottomChrome, { paddingBottom: insets.bottom + 8 }, chromeStyle]}
        >
          <Filmstrip photos={photos} index={index} width={width} onIndexChange={goToIndex} />

          <View style={styles.bottomBar}>
            <Pressable
              style={styles.bottomButton}
              onPress={() => {
                toggleFavorite(current.id);
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }}
            >
              <Text style={[styles.heartIcon, meta.favorite && styles.heartActive]}>
                {meta.favorite ? '♥' : '♡'}
              </Text>
              <Text style={styles.bottomLabel}>最愛</Text>
            </Pressable>

            <Pressable style={styles.bottomButton} onPress={() => setTagEditorOpen(true)}>
              <Text style={styles.bottomIcon}>🏷</Text>
              <Text style={styles.bottomLabel}>
                標籤{meta.tags.length > 0 ? ` (${meta.tags.length})` : ''}
              </Text>
            </Pressable>

            <Pressable style={styles.bottomButton} onPress={() => setCropOpen(true)}>
              <Text style={styles.bottomIcon}>◲</Text>
              <Text style={styles.bottomLabel}>裁切</Text>
            </Pressable>

            <Pressable style={styles.bottomButton} onPress={onDelete}>
              <Text style={styles.bottomIcon}>🗑</Text>
              <Text style={styles.bottomLabel}>移除</Text>
            </Pressable>
          </View>
        </Animated.View>

        <TagEditor
          visible={tagEditorOpen}
          photoId={current.id}
          onClose={() => setTagEditorOpen(false)}
        />

        <Modal visible={cropOpen} animationType="slide" onRequestClose={() => setCropOpen(false)}>
          <CropModal
            uri={current.uri}
            name={current.name}
            onClose={() => setCropOpen(false)}
            onSaved={() => {
              void refresh();
            }}
          />
        </Modal>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'black',
  },
  flex: {
    flex: 1,
  },
  absoluteFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  backdrop: {
    backgroundColor: 'black',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  counter: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    color: 'white',
    fontSize: 24,
    fontWeight: '300',
  },
  bottomChrome: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: 8,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  bottomButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 64,
  },
  heartIcon: {
    fontSize: 26,
    color: 'white',
    lineHeight: 30,
  },
  heartActive: {
    color: '#ff3b30',
  },
  bottomIcon: {
    fontSize: 22,
    lineHeight: 30,
  },
  bottomLabel: {
    color: 'white',
    fontSize: 12,
    marginTop: 2,
  },
});
