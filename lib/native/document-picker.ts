// The only file that touches @react-native-documents/picker. Tests replace this module.
import {
  errorCodes,
  isErrorWithCode,
  pick,
  types,
} from "@react-native-documents/picker";

/** A file as the system picker hands it over (import mode: a readable copy or content URI). */
export type NativePickedFile = {
  uri: string;
  name: string | null;
  type: string | null;
  size: number | null;
  error: string | null;
};

/** What the system picker did: the files, a cancel, or the library's error code. */
export type NativePickResult =
  | { status: "picked"; files: NativePickedFile[] }
  | { status: "cancelled" }
  | { status: "failed"; reason: string };

/** The library's file types for a PDF and for images (MIME on Android, UTI on iOS). */
export const DOCUMENT_TYPES = { pdf: types.pdf, image: types.images } as const;

/** Opens the system document picker in import mode for the given types. */
export const pickFiles = async (
  fileTypes: string[],
  allowMultiSelection: boolean
): Promise<NativePickResult> => {
  try {
    const files = await pick({
      type: fileTypes,
      allowMultiSelection,
      mode: "import",
    });
    return {
      status: "picked",
      files: files.map((file) => ({
        uri: file.uri,
        name: file.name,
        type: file.type,
        size: file.size,
        error: file.error,
      })),
    };
  } catch (error) {
    if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED)
      return { status: "cancelled" };
    return {
      status: "failed",
      reason: isErrorWithCode(error) ? error.code : "UNKNOWN",
    };
  }
};
