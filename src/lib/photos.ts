import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';

import { Photo } from '../types';

/** Name of the App's private photo folder, shown in the Files app under the app. */
export const PHOTOS_FOLDER = 'Photos';

const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'heic',
  'heif',
  'gif',
  'webp',
  'bmp',
  'tiff',
  'tif',
  'avif',
]);

/** The Directory that holds all imported / dropped-in photos. */
export function getPhotosDir(): Directory {
  return new Directory(Paths.document, PHOTOS_FOLDER);
}

/** Make sure the photos folder exists, returning it. */
export function ensurePhotosDir(): Directory {
  const dir = getPhotosDir();
  if (!dir.exists) {
    dir.create();
  }
  return dir;
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
}

function isImageName(name: string): boolean {
  return IMAGE_EXTENSIONS.has(extensionOf(name));
}

/** Stable id: the file path relative to the documents directory. */
function relativeId(uri: string): string {
  const base = Paths.document.uri;
  return uri.startsWith(base) ? uri.slice(base.length) : uri;
}

function collect(dir: Directory, folder: string, out: Photo[]): void {
  let items: (Directory | File)[];
  try {
    items = dir.list();
  } catch {
    return;
  }
  for (const item of items) {
    if (item instanceof Directory) {
      const childFolder = folder ? `${folder}/${item.name}` : item.name;
      collect(item, childFolder, out);
    } else if (isImageName(item.name)) {
      out.push({
        id: relativeId(item.uri),
        uri: item.uri,
        name: item.name,
        folder,
        modifiedAt: item.lastModified ?? item.creationTime ?? 0,
      });
    }
  }
}

/**
 * Recursively scans the App's photo folder and returns the photos,
 * newest first. This reads the App's own sandbox only — never the
 * system camera roll.
 */
export function scanPhotos(): Photo[] {
  const dir = ensurePhotosDir();
  const out: Photo[] = [];
  collect(dir, '', out);
  out.sort((a, b) => b.modifiedAt - a.modifiedAt || a.name.localeCompare(b.name));
  return out;
}

function uniqueDestination(dir: Directory, name: string): File {
  let candidate = new File(dir, name);
  if (!candidate.exists) {
    return candidate;
  }
  const dot = name.lastIndexOf('.');
  const base = dot >= 0 ? name.slice(0, dot) : name;
  const ext = dot >= 0 ? name.slice(dot) : '';
  let i = 1;
  // Find a free "<base>-<n><ext>" name.
  // eslint-disable-next-line no-constant-condition
  while (true) {
    candidate = new File(dir, `${base}-${i}${ext}`);
    if (!candidate.exists) {
      return candidate;
    }
    i += 1;
  }
}

/**
 * Opens the system document picker so the user can import one or more
 * images from the Files app (iCloud Drive, On My iPhone, etc.) into the
 * App's private folder. Returns the number of photos imported.
 */
export async function importPhotos(): Promise<number> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'image/*',
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (result.canceled) {
    return 0;
  }
  const dir = ensurePhotosDir();
  let imported = 0;
  for (const asset of result.assets) {
    try {
      const fallbackName = `photo-${Date.now()}-${imported}.jpg`;
      const dest = uniqueDestination(dir, asset.name || fallbackName);
      new File(asset.uri).copySync(dest);
      imported += 1;
    } catch (error) {
      console.warn('Failed to import', asset.name, error);
    }
  }
  return imported;
}

/** Permanently removes a photo from the App's private folder. */
export function deletePhoto(uri: string): void {
  const file = new File(uri);
  if (file.exists) {
    file.delete();
  }
}

/**
 * Copies a freshly-cropped image (produced in the cache directory by
 * expo-image-manipulator) into the App's private photo folder as a new file,
 * named after the original. Returns the new file's uri.
 */
export function saveCroppedIntoLibrary(cacheUri: string, originalName: string): string {
  const dir = ensurePhotosDir();
  const base = originalName.replace(/\.[^.]+$/, '');
  const dest = uniqueDestination(dir, `${base}-crop.png`);
  new File(cacheUri).copySync(dest);
  return dest.uri;
}
