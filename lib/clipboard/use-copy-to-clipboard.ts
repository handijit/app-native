import { useCallback, useEffect, useRef, useState } from "react";

import copyToClipboard from "./copy-to-clipboard";

export type UseCopyToClipboardOptions = {
  /** How long `copiedText` stays set after a copy, in ms (default 2000). */
  resetAfterMs?: number;
};

export type UseCopyToClipboardResult = {
  /** Copies the text; `false` for empty text. */
  copy: (text: string) => boolean;
  /** The text copied last, until `resetAfterMs` passes: a "Kopyalandı" state for that button. */
  copiedText: string | undefined;
};

/** `copyToClipboard` with a short-lived copied state for the button that copied. */
const useCopyToClipboard = ({
  resetAfterMs = 2000,
}: UseCopyToClipboardOptions = {}): UseCopyToClipboardResult => {
  const [copiedText, setCopiedText] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = useCallback(
    (text: string) => {
      if (!copyToClipboard(text)) return false;
      clearTimeout(timer.current);
      setCopiedText(text);
      timer.current = setTimeout(() => setCopiedText(undefined), resetAfterMs);
      return true;
    },
    [resetAfterMs]
  );

  return { copy, copiedText };
};

export default useCopyToClipboard;
