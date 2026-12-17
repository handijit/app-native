import {
  cacheDirectory,
  downloadFile,
  listEntries,
  makeDirectory,
  openFile,
  removePath,
} from "../native/blob-util";

export type OpenRemoteDocumentOptions = {
  /** The file's http(s) address, e.g. an API endpoint that streams a private PDF. */
  url: string;
  /** Request headers, e.g. `{ Authorization: "Bearer …" }`; sent to `url` only, never logged. */
  headers?: Readonly<Record<string, string>>;
  /** The name the viewer shows; a path keeps its last part, the type's extension is added. */
  fileName: string;
  /** The file's MIME type, which picks the viewer on Android (default `application/pdf`). */
  mimeType?: string;
  /** The download's timeout in milliseconds (default 60000). */
  timeoutMs?: number;
  /** How long a downloaded copy stays in the cache before a later call removes it (default one day). */
  keepForMs?: number;
};

/** Why a document did not open. */
export type OpenDocumentErrorCode =
  "offline" | "timeout" | "http" | "noViewer" | "failed";

/** The error `openRemoteDocument` rejects with: a `code` to branch on, `status` for `http`. */
export class OpenDocumentError extends Error {
  readonly code: OpenDocumentErrorCode;
  /** The HTTP status when `code` is `http` (401, 403, 404, …). */
  readonly status: number | undefined;

  constructor(code: OpenDocumentErrorCode, status?: number) {
    super(
      status === undefined
        ? `openRemoteDocument: ${code}`
        : `openRemoteDocument: ${code} ${status}`
    );
    this.name = "OpenDocumentError";
    this.code = code;
    this.status = status;
  }
}

/** The cache subdirectory every download goes under; only this package writes it. */
const DIRECTORY = "app-native-documents";
const DEFAULT_TIMEOUT_MS = 60_000;
const DEFAULT_KEEP_FOR_MS = 24 * 60 * 60 * 1000;
const MAX_NAME_LENGTH = 100;
const HTTP_URL = /^https?:\/\/[^\s/]+/i;
// Path separators, characters Windows and Android file systems refuse, and control characters.
// eslint-disable-next-line no-control-regex -- control characters are exactly what is removed
const UNSAFE_NAME = /[/\\:*?"<>|\u0000-\u001f\u007f]+/g;
const NETWORK_CODES = new Set([
  "ENOTFOUND",
  "ECONNREFUSED",
  "ECONNRESET",
  "ENETUNREACH",
]);
const EXTENSION_OF: Readonly<Record<string, string>> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

/** A safe file name with the type's extension; "belge" when nothing usable is left. */
const safeName = (fileName: string, mimeType: string): string => {
  // A name given with a path keeps its last part.
  const cleaned = (fileName.split(/[/\\]/).pop() ?? "")
    .replace(UNSAFE_NAME, "-")
    .trim()
    .replace(/^\.+/, "")
    .slice(0, MAX_NAME_LENGTH)
    .trim();
  const name = cleaned === "" ? "belge" : cleaned;
  const extension = EXTENSION_OF[mimeType];
  return extension === undefined || name.toLowerCase().endsWith(`.${extension}`)
    ? name
    : `${name}.${extension}`;
};

/** A positive finite number, or the documented default. */
const positive = (value: number | undefined, fallback: number): number =>
  value !== undefined && Number.isFinite(value) && value > 0 ? value : fallback;

let sequence = 0;

/** Removes the copies older than `keepForMs`; best effort, never fails the call. */
const removeOld = async (
  directory: string,
  keepForMs: number
): Promise<void> => {
  const now = Date.now();
  const entries = await listEntries(directory);
  await Promise.all(
    entries
      .filter((entry) => now - entry.lastModified > keepForMs)
      .map((entry) => removePath(entry.path))
  );
};

/** The library's download error as this API's code. */
const downloadErrorCode = (code: string): OpenDocumentErrorCode => {
  if (code === "ETIMEDOUT") return "timeout";
  return NETWORK_CODES.has(code) ? "offline" : "failed";
};

/**
 * Downloads a file (with the session's headers) to the app's cache and opens it in the system
 * viewer: QuickLook on iOS, the default app for its type on Android. Every call downloads into
 * its own folder, so two documents with the same name never overwrite each other; copies older
 * than `keepForMs` are removed on later calls (the viewer may still be reading the newest).
 * Rejects with an `OpenDocumentError`; a `url` that is not http(s) is a `TypeError`.
 */
const openRemoteDocument = async ({
  url,
  headers = {},
  fileName,
  mimeType = "application/pdf",
  timeoutMs,
  keepForMs,
}: OpenRemoteDocumentOptions): Promise<void> => {
  if (!HTTP_URL.test(url))
    throw new TypeError(
      "openRemoteDocument: expected an http(s) url, received another scheme"
    );
  const root = `${cacheDirectory()}/${DIRECTORY}`;
  await makeDirectory(root).catch(() => {
    throw new OpenDocumentError("failed");
  });
  await removeOld(root, positive(keepForMs, DEFAULT_KEEP_FOR_MS));
  sequence += 1;
  const folder = `${root}/${Date.now().toString(36)}-${sequence.toString(36)}`;
  await makeDirectory(folder).catch(() => {
    throw new OpenDocumentError("failed");
  });
  const path = `${folder}/${safeName(fileName, mimeType)}`;
  const download = await downloadFile(
    url,
    headers,
    path,
    positive(timeoutMs, DEFAULT_TIMEOUT_MS)
  );
  if (download.status === "failed") {
    await removePath(folder);
    throw new OpenDocumentError(downloadErrorCode(download.code));
  }
  if (download.httpStatus < 200 || download.httpStatus > 299) {
    // The error body was written in place of the file; it is not a document.
    await removePath(folder);
    throw new OpenDocumentError("http", download.httpStatus);
  }
  const opened = await openFile(path, mimeType);
  if (opened.status === "failed")
    throw new OpenDocumentError(
      opened.code === "ENOAPP" ? "noViewer" : "failed"
    );
};

export default openRemoteDocument;
