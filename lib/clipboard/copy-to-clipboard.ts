import { setClipboardText } from "../native/clipboard";

/**
 * Copies plain text (a cargo code, a coupon code, an IBAN) to the system clipboard. Empty or
 * whitespace-only text is not copied. Returns whether the text was handed to the clipboard; the
 * app announces it itself ("Kopyalandı"), as the system does not on every platform.
 */
const copyToClipboard = (text: string): boolean => {
  if (text.trim() === "") return false;
  setClipboardText(text);
  return true;
};

export default copyToClipboard;
