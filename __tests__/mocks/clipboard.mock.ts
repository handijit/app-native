// The one mock of lib/native/clipboard: the text last put on the clipboard.
export const clipboard = { text: undefined as string | undefined };

export const setClipboardText = jest.fn((text: string) => {
  clipboard.text = text;
});

export const resetClipboard = (): void => {
  clipboard.text = undefined;
};
