import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ListRenderItemInfo,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLibrary } from '../context/LibraryContext';
import { Photo } from '../types';
import PhotoViewer from '../components/PhotoViewer';

const GRID_SPACING = 2;
const NUM_COLUMNS = 3;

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
  } = useLibrary();

  const [favOnly, setFavOnly] = useState(false);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [importing, setImporting] = useState(false);

  const tileSize = Math.floor((width - GRID_SPACING * (NUM_COLUMNS - 1)) / NUM_COLUMNS);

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

  const onImport = async () => {
    setImporting(true);
    try {
      await importPhotos();
    } finally {
      setImporting(false);
    }
  };

  const renderItem = ({ item, index }: ListRenderItemInfo<Photo>) => {
    const isFav = getMeta(item.id).favorite;
    const isRightEdge = (index + 1) % NUM_COLUMNS === 0;
    return (
      <Pressable
        onPress={() => setViewerIndex(index)}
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
        {isFav && (
          <View style={styles.favBadge}>
            <Text style={styles.favBadgeText}>♥</Text>
          </View>
        )}
      </Pressable>
    );
  };

  const showEmpty = !loading && filtered.length === 0;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>相簿</Text>
        <Pressable style={styles.importButton} onPress={onImport} disabled={importing}>
          {importing ? (
            <ActivityIndicator color="white" size="small" />
          ) : (
            <Text style={styles.importButtonText}>＋ 匯入</Text>
          )}
        </Pressable>
      </View>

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
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          numColumns={NUM_COLUMNS}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          ListFooterComponent={
            filtered.length > 0 ? (
              <Text style={styles.count}>{filtered.length} 張照片</Text>
            ) : null
          }
        />
      )}

      {viewerIndex !== null && (
        <PhotoViewer
          photos={filtered}
          initialIndex={Math.min(viewerIndex, filtered.length - 1)}
          onClose={() => setViewerIndex(null)}
        />
      )}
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
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#111827',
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
  count: {
    textAlign: 'center',
    color: '#9ca3af',
    fontSize: 13,
    paddingVertical: 16,
  },
});
