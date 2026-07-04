import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  deletePhoto as deletePhotoFs,
  importPhotos as importPhotosFs,
  scanPhotos,
} from '../lib/photos';
import { loadMeta, MetaMap, saveMeta } from '../lib/metadata';
import { EMPTY_META, Photo, PhotoMeta } from '../types';

type LibraryContextValue = {
  photos: Photo[];
  meta: MetaMap;
  loading: boolean;
  refresh: () => Promise<void>;
  importPhotos: () => Promise<number>;
  removePhoto: (photo: Photo) => Promise<void>;
  getMeta: (id: string) => PhotoMeta;
  toggleFavorite: (id: string) => void;
  addTag: (id: string, tag: string) => void;
  removeTag: (id: string, tag: string) => void;
  addTagToMany: (ids: string[], tag: string) => void;
  setFavoriteMany: (ids: string[], favorite: boolean) => void;
  removeMany: (photos: Photo[]) => Promise<void>;
  allTags: string[];
};

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error('useLibrary must be used within a LibraryProvider');
  }
  return ctx;
}

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [meta, setMeta] = useState<MetaMap>({});
  const [loading, setLoading] = useState(true);

  const metaRef = useRef<MetaMap>(meta);
  metaRef.current = meta;

  const persist = useCallback((next: MetaMap) => {
    setMeta(next);
    void saveMeta(next);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [list, storedMeta] = await Promise.all([
        Promise.resolve().then(scanPhotos),
        loadMeta(),
      ]);
      setPhotos(list);
      setMeta(storedMeta);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const importPhotos = useCallback(async () => {
    const count = await importPhotosFs();
    if (count > 0) {
      await refresh();
    }
    return count;
  }, [refresh]);

  const removePhoto = useCallback(
    async (photo: Photo) => {
      deletePhotoFs(photo.uri);
      const next = { ...metaRef.current };
      delete next[photo.id];
      persist(next);
      await refresh();
    },
    [persist, refresh]
  );

  const getMeta = useCallback(
    (id: string): PhotoMeta => meta[id] ?? EMPTY_META,
    [meta]
  );

  const toggleFavorite = useCallback(
    (id: string) => {
      const current = metaRef.current[id] ?? EMPTY_META;
      persist({
        ...metaRef.current,
        [id]: { ...current, favorite: !current.favorite },
      });
    },
    [persist]
  );

  const addTag = useCallback(
    (id: string, rawTag: string) => {
      const tag = rawTag.trim();
      if (!tag) {
        return;
      }
      const current = metaRef.current[id] ?? EMPTY_META;
      if (current.tags.includes(tag)) {
        return;
      }
      persist({
        ...metaRef.current,
        [id]: { ...current, tags: [...current.tags, tag] },
      });
    },
    [persist]
  );

  const removeTag = useCallback(
    (id: string, tag: string) => {
      const current = metaRef.current[id] ?? EMPTY_META;
      persist({
        ...metaRef.current,
        [id]: { ...current, tags: current.tags.filter((t) => t !== tag) },
      });
    },
    [persist]
  );

  const addTagToMany = useCallback(
    (ids: string[], rawTag: string) => {
      const tag = rawTag.trim();
      if (!tag || ids.length === 0) {
        return;
      }
      const next = { ...metaRef.current };
      ids.forEach((id) => {
        const current = next[id] ?? EMPTY_META;
        if (!current.tags.includes(tag)) {
          next[id] = { ...current, tags: [...current.tags, tag] };
        }
      });
      persist(next);
    },
    [persist]
  );

  const setFavoriteMany = useCallback(
    (ids: string[], favorite: boolean) => {
      if (ids.length === 0) {
        return;
      }
      const next = { ...metaRef.current };
      ids.forEach((id) => {
        const current = next[id] ?? EMPTY_META;
        next[id] = { ...current, favorite };
      });
      persist(next);
    },
    [persist]
  );

  const removeMany = useCallback(
    async (toRemove: Photo[]) => {
      if (toRemove.length === 0) {
        return;
      }
      const next = { ...metaRef.current };
      toRemove.forEach((photo) => {
        deletePhotoFs(photo.uri);
        delete next[photo.id];
      });
      persist(next);
      await refresh();
    },
    [persist, refresh]
  );

  const allTags = useMemo(() => {
    const set = new Set<string>();
    Object.values(meta).forEach((m) => m.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [meta]);

  const value = useMemo<LibraryContextValue>(
    () => ({
      photos,
      meta,
      loading,
      refresh,
      importPhotos,
      removePhoto,
      getMeta,
      toggleFavorite,
      addTag,
      removeTag,
      addTagToMany,
      setFavoriteMany,
      removeMany,
      allTags,
    }),
    [
      photos,
      meta,
      loading,
      refresh,
      importPhotos,
      removePhoto,
      getMeta,
      toggleFavorite,
      addTag,
      removeTag,
      addTagToMany,
      setFavoriteMany,
      removeMany,
      allTags,
    ]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}
