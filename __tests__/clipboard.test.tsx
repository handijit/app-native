import { act, renderHook } from "@testing-library/react-native";

import copyToClipboard from "../lib/clipboard/copy-to-clipboard";
import useCopyToClipboard from "../lib/clipboard/use-copy-to-clipboard";

import { clipboard, setClipboardText } from "./mocks/clipboard.mock";

describe("copyToClipboard", () => {
  it("puts the text on the clipboard", () => {
    expect(copyToClipboard("HD20260028")).toBe(true);
    expect(clipboard.text).toBe("HD20260028");
  });

  it("does not copy empty text", () => {
    expect(copyToClipboard("  ")).toBe(false);
    expect(setClipboardText).not.toHaveBeenCalled();
  });
});

describe("useCopyToClipboard", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("keeps the copied text for a while, then clears it", async () => {
    const { result } = await renderHook(() =>
      useCopyToClipboard({ resetAfterMs: 1000 })
    );
    let copied = false;
    await act(async () => {
      copied = result.current.copy("KUPON50");
    });
    expect(copied).toBe(true);
    expect(result.current.copiedText).toBe("KUPON50");
    expect(clipboard.text).toBe("KUPON50");
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(result.current.copiedText).toBeUndefined();
  });

  it("restarts the timer on a second copy and ignores empty text", async () => {
    const { result, unmount } = await renderHook(() => useCopyToClipboard());
    await act(async () => {
      result.current.copy("A");
    });
    await act(async () => {
      jest.advanceTimersByTime(1500);
      result.current.copy("B");
    });
    await act(async () => {
      jest.advanceTimersByTime(1500);
    });
    expect(result.current.copiedText).toBe("B");
    let copied = true;
    await act(async () => {
      copied = result.current.copy("");
    });
    expect(copied).toBe(false);
    expect(result.current.copiedText).toBe("B");
    await unmount();
  });
});
