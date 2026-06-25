import AsyncStorage from '@react-native-async-storage/async-storage';

import { PhotoMeta } from '../types';

const STORAGE_KEY = 'pp_photo.metadata.v1';

/** Map of photo id -> its favorite / tags metadata. */
export type MetaMap = Record<string, PhotoMeta>;

export async function loadMeta(): Promise<MetaMap> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as MetaMap;
    }
    return {};
  } catch (error) {
    console.warn('Failed to load metadata', error);
    return {};
  }
}

export async function saveMeta(map: MetaMap): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch (error) {
    console.warn('Failed to save metadata', error);
  }
}
