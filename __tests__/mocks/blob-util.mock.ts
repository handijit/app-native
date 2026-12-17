import type {
  NativeDownloadResult,
  NativeEntry,
  NativeOpenResult,
} from "../../lib/native/blob-util";

// The one mock of lib/native/blob-util: an in-memory cache directory and scripted results.
export const blobUtil = {
  directories: new Set<string>(),
  entries: [] as NativeEntry[],
  removed: [] as string[],
  failMakeDirectory: false,
  nextDownload: { status: "done", httpStatus: 200 } as NativeDownloadResult,
  nextOpen: { status: "opened" } as NativeOpenResult,
  downloads: [] as {
    url: string;
    headers: Readonly<Record<string, string>>;
    path: string;
    timeoutMs: number;
  }[],
  opened: [] as { path: string; mimeType: string }[],
};

export const cacheDirectory = jest.fn((): string => "/cache");

export const makeDirectory = jest.fn((path: string): Promise<void> => {
  if (blobUtil.failMakeDirectory) return Promise.reject(new Error("EACCES"));
  blobUtil.directories.add(path);
  return Promise.resolve();
});

export const listEntries = jest.fn((path: string): Promise<NativeEntry[]> =>
  Promise.resolve(
    blobUtil.entries.filter((entry) => entry.path.startsWith(`${path}/`))
  )
);

export const removePath = jest.fn((path: string): Promise<void> => {
  blobUtil.removed.push(path);
  return Promise.resolve();
});

export const downloadFile = jest.fn(
  (
    url: string,
    headers: Readonly<Record<string, string>>,
    path: string,
    timeoutMs: number
  ): Promise<NativeDownloadResult> => {
    blobUtil.downloads.push({ url, headers, path, timeoutMs });
    return Promise.resolve(blobUtil.nextDownload);
  }
);

export const openFile = jest.fn(
  (path: string, mimeType: string): Promise<NativeOpenResult> => {
    blobUtil.opened.push({ path, mimeType });
    return Promise.resolve(blobUtil.nextOpen);
  }
);

export const resetBlobUtil = (): void => {
  blobUtil.directories.clear();
  blobUtil.entries = [];
  blobUtil.removed.length = 0;
  blobUtil.failMakeDirectory = false;
  blobUtil.nextDownload = { status: "done", httpStatus: 200 };
  blobUtil.nextOpen = { status: "opened" };
  blobUtil.downloads.length = 0;
  blobUtil.opened.length = 0;
};
