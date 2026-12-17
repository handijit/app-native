// The only file that touches react-native-blob-util. Tests replace this module.
import { config, fs, open } from "react-native-blob-util";

/** A file or directory in a listed directory. */
export type NativeEntry = { path: string; lastModified: number };

/** A finished download (any HTTP status), or the library's error code. */
export type NativeDownloadResult =
  { status: "done"; httpStatus: number } | { status: "failed"; code: string };

/** The viewer opened, or the library's error code (ENOAPP: no app for the type). */
export type NativeOpenResult =
  { status: "opened" } | { status: "failed"; code: string };

/** The library's error code; the message is dropped (it may carry the URL). */
const codeOf = (error: unknown): string =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  typeof error.code === "string"
    ? error.code
    : "EUNSPECIFIED";

/** The app's cache directory (iOS Caches, Android cacheDir): the system may clear it. */
export const cacheDirectory = (): string => fs.dirs.CacheDir;

/** Creates the directory when it is missing. */
export const makeDirectory = async (path: string): Promise<void> => {
  if (!(await fs.exists(path))) await fs.mkdir(path);
};

/** The entries of a directory with their last change; none when it cannot be read. */
export const listEntries = async (path: string): Promise<NativeEntry[]> => {
  try {
    const stats = await fs.ls(path, { stats: true });
    return stats.map((stat) => ({
      path: stat.path,
      lastModified: stat.lastModified,
    }));
  } catch {
    return [];
  }
};

/** Removes a file or a directory with its contents; a failure leaves it for the next clean. */
export const removePath = async (path: string): Promise<void> => {
  try {
    await fs.unlink(path);
  } catch {
    // The cache is the system's to clear as well; a file that stays is removed next time.
  }
};

/**
 * Downloads with GET straight to `path`. Redirects are not followed, so the headers (a bearer
 * token) never reach another host.
 */
export const downloadFile = async (
  url: string,
  headers: Readonly<Record<string, string>>,
  path: string,
  timeoutMs: number
): Promise<NativeDownloadResult> => {
  try {
    const response = await config({
      path,
      overwrite: true,
      timeout: timeoutMs,
      followRedirect: false,
    }).fetch("GET", url, { ...headers });
    return { status: "done", httpStatus: response.info().status };
  } catch (error) {
    return { status: "failed", code: codeOf(error) };
  }
};

/**
 * Opens a local file in the system viewer: QuickLook's full-screen preview on iOS
 * (UIDocumentInteractionController), an ACTION_VIEW intent through the library's FileProvider
 * on Android.
 */
export const openFile = async (
  path: string,
  mimeType: string
): Promise<NativeOpenResult> => {
  try {
    await open.file(path, { mime: mimeType });
    return { status: "opened" };
  } catch (error) {
    return { status: "failed", code: codeOf(error) };
  }
};
