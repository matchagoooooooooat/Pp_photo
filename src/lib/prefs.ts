import AsyncStorage from '@react-native-async-storage/async-storage';

const COLUMNS_KEY = 'pp_photo.gridColumns.v1';

/** Column counts the grid can pinch between, mirroring the iOS Photos app. */
export const COLUMN_OPTIONS = [1, 3, 5, 20] as const;
export const DEFAULT_COLUMNS = 3;

export async function loadColumns(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(COLUMNS_KEY);
    const n = raw ? parseInt(raw, 10) : NaN;
    return (COLUMN_OPTIONS as readonly number[]).includes(n) ? n : DEFAULT_COLUMNS;
  } catch {
    return DEFAULT_COLUMNS;
  }
}

export async function saveColumns(columns: number): Promise<void> {
  try {
    await AsyncStorage.setItem(COLUMNS_KEY, String(columns));
  } catch {
    // ignore persistence errors
  }
}
