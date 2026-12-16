// The only file that touches @react-native-clipboard/clipboard. Tests replace this module.
import Clipboard from "@react-native-clipboard/clipboard";

/** Puts plain text on the system clipboard. */
export const setClipboardText = (text: string): void => {
  Clipboard.setString(text);
};
