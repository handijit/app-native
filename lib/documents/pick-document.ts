import { DOCUMENT_TYPES, pickFiles } from "../native/document-picker";

/** What may be picked: PDF files and/or images. */
export type DocumentKind = "pdf" | "image";

export type PickDocumentOptions = {
  /** At least one kind; the picker shows only these. */
  kinds: readonly DocumentKind[];
  /** Several files at once (default one). */
  allowMultiple?: boolean;
  /** The largest file accepted, in bytes; a larger one is rejected, not returned. */
  maxBytes?: number;
};

/** A picked file, ready for an upload (`uri` reads with fetch or goes into FormData). */
export type PickedDocument = {
  uri: string;
  name: string;
  mimeType: string;
  size: number;
};

/** A file the person chose that cannot be used, and why. */
export type RejectedDocument = {
  name: string;
  reason: "tooLarge" | "wrongType" | "unreadable";
};

export type PickDocumentResult =
  | {
      status: "picked";
      documents: PickedDocument[];
      rejected: RejectedDocument[];
    }
  | { status: "cancelled" }
  | { status: "failed"; reason: string };

const MIME_OF: Readonly<Record<DocumentKind, (mime: string) => boolean>> = {
  pdf: (mime) => mime === "application/pdf",
  image: (mime) => mime.startsWith("image/"),
};

const EXTENSION_MIME: Readonly<Record<string, string>> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
};

/** The MIME type the picker gave, or the one the file's extension names. */
const mimeOf = (type: string | null, name: string): string | undefined => {
  if (type && type.includes("/")) return type.toLowerCase();
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  return EXTENSION_MIME[extension];
};

/**
 * Opens the system document picker (Files on iOS, the Storage Access Framework on Android; no
 * permission is asked) for PDF files and/or images. Every chosen file comes back checked: its
 * type is one of `kinds` and its size within `maxBytes`, or it is listed in `rejected` with the
 * reason, so the app says why instead of uploading what the server refuses.
 */
const pickDocument = async ({
  kinds,
  allowMultiple = false,
  maxBytes,
}: PickDocumentOptions): Promise<PickDocumentResult> => {
  if (kinds.length === 0)
    throw new Error("pickDocument: name at least one kind");
  const result = await pickFiles(
    kinds.map((kind) => DOCUMENT_TYPES[kind]),
    allowMultiple
  );
  if (result.status !== "picked") return result;
  const documents: PickedDocument[] = [];
  const rejected: RejectedDocument[] = [];
  for (const file of result.files) {
    const name = file.name ?? file.uri.split("/").pop() ?? "belge";
    const mimeType = mimeOf(file.type, name);
    if (file.error || file.size === null)
      rejected.push({ name, reason: "unreadable" });
    else if (!mimeType || !kinds.some((kind) => MIME_OF[kind](mimeType)))
      rejected.push({ name, reason: "wrongType" });
    else if (maxBytes !== undefined && file.size > maxBytes)
      rejected.push({ name, reason: "tooLarge" });
    else documents.push({ uri: file.uri, name, mimeType, size: file.size });
  }
  return { status: "picked", documents, rejected };
};

export default pickDocument;
