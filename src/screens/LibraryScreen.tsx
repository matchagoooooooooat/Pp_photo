import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  ListRenderItemInfo,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLibrary } from '../context/LibraryContext';
import { Photo } from '../types';
import { COLUMN_OPTIONS, DEFAULT_COLUMNS, loadColumns, saveColumns } from '../lib/prefs';
import PhotoViewer from '../components/PhotoViewer';
import BatchTagModal from '../components/BatchTagModal';
import SettingsModal from '../components/SettingsModal';

const GRID_SPACING = 2;

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const {
    photos,
    loading,
    refresh,
    importPhotos,
    getMeta,
    meta,
    allTags,
    addTagToMany,
    setFavoriteMany,
    removeMany,
  } = useLibrary();

  const [favOnly, setFavOnly] = useState(false);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [importing, setImporting] = useState(false);

  const [numColumns, setNumColumns] = useState(DEFAULT_COLUMNS);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [batchTagOpen, setBatchTagOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    void loadColumns().then(setNumColumns);
  }, []);

  const tileSize = Math.floor((width - GRID_SPACING * (numColumns - 1)) / numColumns);

  const filtered = useMemo(() => {
    return photos.filter((p) => {
      const m = getMeta(p.id);
      if (favOnly && !m.favorite) {
        return false;
      }
      if (activeTag && !m.tags.includes(activeTag)) {
        return false;
      }
      return true;
    });
    // meta is included so the list re-filters when favorites/tags change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photos, meta, favOnly, activeTag, getMeta]);

  // Latest-value refs so the (JS-thread) gesture callbacks read current state.
  const filteredRef = useRef(filtered);
  const selectedRef = useRef(selected);
  const selectModeRef = useRef(selectMode);
  const numColumnsRef = useRef(numColumns);
  const tileSizeRef = useRef(tileSize);
  const scrollYRef = useRef(0);
  const gridTopRef = useRef(0);
  const gridLeftRef = useRef(0);
  const dragBaseRef = useRef<Set<string>>(new Set());
  const dragAnchorRef = useRef<number | null>(null);
  const gridViewRef = useRef<View>(null);

  filteredRef.current = filtered;
  selectedRef.current = selected;
  selectModeRef.current = selectMode;
  numColumnsRef.current = numColumns;
  tileSizeRef.current = tileSize;

  const selectedPhotos = useMemo(
    () => filtered.filter((p) => selected.has(p.id)),
    [filtered, selected]
  );

  const exitSelectMode = useCallback(() => {
    setSelectMode(false);
    setSelected(new Set());
    dragAnchorRef.current = null;
  }, []);

  const toggleSelect = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  // Maps a screen point to a photo index in the grid.
  const pointToIndex = useCallback((absX: number, absY: number): number | null => {
    const list = filteredRef.current;
    if (list.length === 0) {
      return null;
    }
    const pitch = tileSizeRef.current + GRID_SPACING;
    const cols = numColumnsRef.current;
    const lx = absX - gridLeftRef.current;
    const cy = absY - gridTopRef.current + scrollYRef.current;
    let col = Math.floor(lx / pitch);
    col = Math.max(0, Math.min(cols - 1, col));
    let row = Math.floor(cy / pitch);
    row = Math.max(0, row);
    const idx = row * cols + col;
    return Math.max(0, Math.min(list.length - 1, idx));
  }, []);

  const applyDragRange = useCallback((current: number) => {
    const anchor = dragAnchorRef.current;
    if (anchor == null) {
      return;
    }
    const lo = Math.min(anchor, current);
    const hi = Math.max(anchor, current);
    const next = new Set(dragBaseRef.current);
    const list = filteredRef.current;
    for (let i = lo; i <= hi; i += 1) {
      if (list[i]) {
        next.add(list[i].id);
      }
    }
    setSelected(next);
  }, []);

  // Pinch to change how many photos per row (1 / 3 / 5 / 20), like iOS Photos.
  const pinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .runOnJS(true)
        .onEnd((e) => {
          const opts = COLUMN_OPTIONS as readonly number[];
          let i = opts.indexOf(numColumnsRef.current);
          if (i < 0) {
            i = opts.indexOf(DEFAULT_COLUMNS);
          }
          if (e.scale > 1.1 && i > 0) {
            i -= 1; // zoom in → bigger photos → fewer columns
          } else if (e.scale < 0.9 && i < opts.length - 1) {
            i += 1; // zoom out → smaller photos → more columns
          }
          const next = opts[i];
          if (next !== numColumnsRef.current) {
            setNumColumns(next);
            void saveColumns(next);
            void Haptics.selectionAsync();
          }
        }),
    []
  );

  // Long-press then drag to select a range of photos, like iOS Photos.
  const dragSelectGesture = useMemo(
    () =>
      Gesture.Pan()
        .activateAfterLongPress(220)
        .runOnJS(true)
        .onStart((e) => {
          const idx = pointToIndex(e.absoluteX, e.absoluteY);
          if (idx == null) {
            return;
          }
          if (!selectModeRef.current) {
            setSelectMode(true);
          }
          dragBaseRef.current = new Set(selectedRef.current);
          dragAnchorRef.current = idx;
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          applyDragRange(idx);
        })
        .onUpdate((e) => {
          if (dragAnchorRef.current == null) {
            return;
          }
          const idx = pointToIndex(e.absoluteX, e.absoluteY);
          if (idx != null) {
            applyDragRange(idx);
          }
        })
        .onEnd(() => {
          dragAnchorRef.current = null;
        }),
    [pointToIndex, applyDragRange]
  );

  const gridGesture = useMemo(
    () => Gesture.Simultaneous(pinchGesture, dragSelectGesture),
    [pinchGesture, dragSelectGesture]
  );

  const measureGrid = useCallback(() => {
    gridViewRef.current?.measureInWindow((x, y) => {
      gridLeftRef.current = x;
      gridTopRef.current = y;
    });
  }, []);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollYRef.current = e.nativeEvent.contentOffset.y;
  }, []);

  const onImport = async () => {
    setImporting(true);
    try {
      await importPhotos();
    } finally {
      setImporting(false);
    }
  };

  const onPressItem = useCallback(
    (item: Photo, index: number) => {
      if (selectMode) {
        toggleSelect(item.id);
      } else {
        setViewerIndex(index);
      }
    },
    [selectMode, toggleSelect]
  );

  const renderItem = ({ item, index }: ListRenderItemInfo<Photo>) => {
    const isFav = getMeta(item.id).favorite;
    const isRightEdge = (index + 1) % numColumns === 0;
    const isSelected = selected.has(item.id);
    return (
      <Pressable
        onPress={() => onPressItem(item, index)}
        style={{
          width: tileSize,
          height: tileSize,
          marginRight: isRightEdge ? 0 : GRID_SPACING,
          marginBottom: GRID_SPACING,
        }}
      >
        <Image
          source={{ uri: item.uri }}
          style={styles.thumb}
          contentFit="cover"
          cachePolicy="memory-disk"
          recyclingKey={item.id}
          transition={120}
        />
        {isFav && !selectMode && (
          <View style={styles.favBadge}>
            <Text style={styles.favBadgeText}>♥</Text>
          </View>
        )}
        {selectMode && (
          <>
            {isSelected && <View style={styles.selectedOverlay} />}
            <View style={[styles.checkCircle, isSelected && styles.checkCircleOn]}>
              {isSelected && <Text style={styles.checkMark}>✓</Text>}
            </View>
          </>
        )}
      </Pressable>
    );
  };

  const onBatchDelete = () => {
    if (selectedPhotos.length === 0) {
      return;
    }
    Alert.alert(
      '刪除照片',
      `確定要從這個 App 移除 ${selectedPhotos.length} 張照片嗎？（不影響系統相簿）`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '刪除',
          style: 'destructive',
          onPress: async () => {
            await removeMany(selectedPhotos);
            exitSelectMode();
          },
        },
      ]
    );
  };

  const onBatchFavorite = (favorite: boolean) => {
    setFavoriteMany(
      selectedPhotos.map((p) => p.id),
      favorite
    );
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const showEmpty = !loading && filtered.length === 0;
  const selCount = selectedPhotos.length;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Header */}
      {selectMode ? (
        <View style={styles.header}>
          <Pressable hitSlop={12} onPress={exitSelectMode}>
            <Text style={styles.headerAction}>取消</Text>
          </Pressable>
          <Text style={styles.headerCount}>
            {selCount > 0 ? `已選 ${selCount} 張` : '選取項目'}
          </Text>
          <Pressable
            hitSlop={12}
            onPress={() => setSelected(new Set(filtered.map((p) => p.id)))}
          >
            <Text style={styles.headerAction}>全選</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.header}>
          <Text style={styles.title}>相簿</Text>
          <View style={styles.headerRight}>
            {filtered.length > 0 && (
              <Pressable hitSlop={10} onPress={() => setSelectMode(true)}>
                <Text style={styles.headerAction}>選取</Text>
              </Pressable>
            )}
            <Pressable hitSlop={10} onPress={() => setSettingsOpen(true)}>
              <Text style={styles.gear}>⚙︎</Text>
            </Pressable>
            <Pressable style={styles.importButton} onPress={onImport} disabled={importing}>
              {importing ? (
                <ActivityIndicator color="white" size="small" />
              ) : (
                <Text style={styles.importButtonText}>＋ 匯入</Text>
              )}
            </Pressable>
          </View>
        </View>
      )}

      {!selectMode && (
        <>
          <View style={styles.filterRow}>
            <Pressable
              style={[styles.segment, !favOnly && styles.segmentActive]}
              onPress={() => setFavOnly(false)}
            >
              <Text style={[styles.segmentText, !favOnly && styles.segmentTextActive]}>全部</Text>
            </Pressable>
            <Pressable
              style={[styles.segment, favOnly && styles.segmentActive]}
              onPress={() => setFavOnly(true)}
            >
              <Text style={[styles.segmentText, favOnly && styles.segmentTextActive]}>♥ 最愛</Text>
            </Pressable>
          </View>

          {allTags.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.tagBar}
              contentContainerStyle={styles.tagBarContent}
            >
              {allTags.map((tag) => {
                const active = activeTag === tag;
                return (
                  <Pressable
                    key={tag}
                    style={[styles.tagChip, active && styles.tagChipActive]}
                    onPress={() => setActiveTag(active ? null : tag)}
                  >
                    <Text style={[styles.tagChipText, active && styles.tagChipTextActive]}>
                      {tag}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </>
      )}

      {showEmpty ? (
        <ScrollView
          contentContainerStyle={styles.emptyWrap}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}
        >
          <Text style={styles.emptyTitle}>
            {favOnly || activeTag ? '沒有符合的照片' : '還沒有照片'}
          </Text>
          {!favOnly && !activeTag && (
            <Text style={styles.emptyText}>
              新增照片的方式：{'\n\n'}
              1. 按右上角「＋ 匯入」，從「檔案」App 選取照片。{'\n\n'}
              2. 或在「檔案」App →「我的 iPhone」→「Pp_photo」→「Photos」資料夾放入照片，
              再下拉這個畫面重新整理。{'\n\n'}
              這個 App 只會讀取自己的資料夾，不會動到系統相簿。
            </Text>
          )}
        </ScrollView>
      ) : (
        <GestureDetector gesture={gridGesture}>
          <View style={styles.gridWrap} ref={gridViewRef} onLayout={measureGrid} collapsable={false}>
            <FlatList
              key={`grid-${numColumns}`}
              data={filtered}
              keyExtractor={(item) => item.id}
              renderItem={renderItem}
              numColumns={numColumns}
              extraData={`${selected.size}-${selectMode}-${numColumns}`}
              onScroll={onScroll}
              scrollEventThrottle={16}
              refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}
              contentContainerStyle={{ paddingBottom: (selectMode ? 96 : 24) + insets.bottom }}
              ListFooterComponent={
                filtered.length > 0 ? (
                  <Text style={styles.count}>{filtered.length} 張照片</Text>
                ) : null
              }
            />
          </View>
        </GestureDetector>
      )}

      {/* Selection action bar */}
      {selectMode && (
        <View style={[styles.actionBar, { paddingBottom: insets.bottom + 8 }]}>
          <Pressable
            style={styles.actionButton}
            disabled={selCount === 0}
            onPress={() => setBatchTagOpen(true)}
          >
            <Text style={[styles.actionIcon, selCount === 0 && styles.actionDisabled]}>🏷</Text>
            <Text style={[styles.actionLabel, selCount === 0 && styles.actionDisabled]}>標籤</Text>
          </Pressable>
          <Pressable
            style={styles.actionButton}
            disabled={selCount === 0}
            onPress={() => onBatchFavorite(true)}
          >
            <Text style={[styles.actionIcon, selCount === 0 && styles.actionDisabled]}>♥</Text>
            <Text style={[styles.actionLabel, selCount === 0 && styles.actionDisabled]}>最愛</Text>
          </Pressable>
          <Pressable
            style={styles.actionButton}
            disabled={selCount === 0}
            onPress={() => onBatchFavorite(false)}
          >
            <Text style={[styles.actionIcon, selCount === 0 && styles.actionDisabled]}>♡</Text>
            <Text style={[styles.actionLabel, selCount === 0 && styles.actionDisabled]}>取消最愛</Text>
          </Pressable>
          <Pressable
            style={styles.actionButton}
            disabled={selCount === 0}
            onPress={onBatchDelete}
          >
            <Text style={[styles.actionIcon, selCount === 0 && styles.actionDisabled]}>🗑</Text>
            <Text style={[styles.actionLabel, styles.danger, selCount === 0 && styles.actionDisabled]}>
              刪除
            </Text>
          </Pressable>
        </View>
      )}

      {viewerIndex !== null && (
        <PhotoViewer
          photos={filtered}
          initialIndex={Math.min(viewerIndex, filtered.length - 1)}
          onClose={() => setViewerIndex(null)}
        />
      )}

      <BatchTagModal
        visible={batchTagOpen}
        count={selCount}
        onApply={(tag) => {
          addTagToMany(
            selectedPhotos.map((p) => p.id),
            tag
          );
          exitSelectMode();
        }}
        onClose={() => setBatchTagOpen(false)}
      />

      <SettingsModal visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'white',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 56,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#111827',
  },
  headerAction: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007aff',
  },
  headerCount: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  gear: {
    fontSize: 22,
    color: '#374151',
  },
  importButton: {
    backgroundColor: '#007aff',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    minWidth: 84,
    alignItems: 'center',
    justifyContent: 'center',
  },
  importButtonText: {
    color: 'white',
    fontSize: 15,
    fontWeight: '600',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  segment: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#f3f4f6',
  },
  segmentActive: {
    backgroundColor: '#111827',
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  segmentTextActive: {
    color: 'white',
  },
  tagBar: {
    maxHeight: 44,
    flexGrow: 0,
  },
  tagBarContent: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 8,
  },
  tagChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#eef2ff',
    marginRight: 8,
  },
  tagChipActive: {
    backgroundColor: '#4f46e5',
  },
  tagChipText: {
    fontSize: 13,
    color: '#4338ca',
    fontWeight: '600',
  },
  tagChipTextActive: {
    color: 'white',
  },
  gridWrap: {
    flex: 1,
  },
  thumb: {
    width: '100%',
    height: '100%',
    backgroundColor: '#e5e7eb',
  },
  favBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
  },
  favBadgeText: {
    color: 'white',
    fontSize: 16,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  selectedOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,122,255,0.25)',
    borderWidth: 3,
    borderColor: '#007aff',
  },
  checkCircle: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'white',
    backgroundColor: 'rgba(0,0,0,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleOn: {
    backgroundColor: '#007aff',
    borderColor: 'white',
  },
  checkMark: {
    color: 'white',
    fontSize: 15,
    fontWeight: '800',
  },
  actionBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: 10,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e5e7eb',
  },
  actionButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 60,
  },
  actionIcon: {
    fontSize: 22,
    color: '#007aff',
    lineHeight: 28,
  },
  actionLabel: {
    fontSize: 11,
    color: '#007aff',
    marginTop: 2,
  },
  danger: {
    color: '#ff3b30',
  },
  actionDisabled: {
    color: '#c7c7cc',
  },
  count: {
    textAlign: 'center',
    color: '#9ca3af',
    fontSize: 13,
    paddingVertical: 16,
  },
  emptyWrap: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 21,
    color: '#6b7280',
    textAlign: 'left',
  },
});
