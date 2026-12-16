import type { NativePickResult } from "../../lib/native/document-picker";

// The one mock of lib/native/document-picker: what the system picker returns next.
export const documentPicker = {
  next: { status: "cancelled" } as NativePickResult,
  calls: [] as { fileTypes: string[]; allowMultiSelection: boolean }[],
};

export const DOCUMENT_TYPES = {
  pdf: "application/pdf",
  image: "image/*",
} as const;

export const pickFiles = jest.fn(
  (
    fileTypes: string[],
    allowMultiSelection: boolean
  ): Promise<NativePickResult> => {
    documentPicker.calls.push({ fileTypes, allowMultiSelection });
    return Promise.resolve(documentPicker.next);
  }
);

export const resetDocumentPicker = (): void => {
  documentPicker.next = { status: "cancelled" };
  documentPicker.calls.length = 0;
};
