export type PhotoMeta = {
  favorite: boolean;
  tags: string[];
};

export type Photo = {
  /** Stable id: path of the file relative to the documents directory. */
  id: string;
  /** Full file:// uri used to load the image. */
  uri: string;
  /** File name including extension. */
  name: string;
  /** Sub-folder under the photos root ('' when at the root). */
  folder: string;
  /** Modification time in ms since epoch, used for sorting (newest first). */
  modifiedAt: number;
};

export const EMPTY_META: PhotoMeta = { favorite: false, tags: [] };
