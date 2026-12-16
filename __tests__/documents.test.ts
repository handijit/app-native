import { pickDocument } from "../lib";

import { documentPicker } from "./mocks/document-picker.mock";

const file = (
  name: string | null,
  type: string | null,
  size: number | null,
  error = null
) => ({
  uri: `file:///tmp/${name ?? "x"}`,
  name,
  type,
  size,
  error,
});

describe("pickDocument", () => {
  it("asks the picker for the kinds and returns the files that fit", async () => {
    documentPicker.next = {
      status: "picked",
      files: [
        file("izin.pdf", "application/pdf", 1_000),
        file("foto.jpg", "image/jpeg", 2_000),
      ],
    };
    const result = await pickDocument({
      kinds: ["pdf", "image"],
      allowMultiple: true,
    });
    expect(documentPicker.calls).toEqual([
      { fileTypes: ["application/pdf", "image/*"], allowMultiSelection: true },
    ]);
    expect(result).toEqual({
      status: "picked",
      documents: [
        {
          uri: "file:///tmp/izin.pdf",
          name: "izin.pdf",
          mimeType: "application/pdf",
          size: 1_000,
        },
        {
          uri: "file:///tmp/foto.jpg",
          name: "foto.jpg",
          mimeType: "image/jpeg",
          size: 2_000,
        },
      ],
      rejected: [],
    });
  });

  it("rejects a file too large, of another type or unreadable, with the reason", async () => {
    documentPicker.next = {
      status: "picked",
      files: [
        file("buyuk.pdf", "application/pdf", 11_000),
        file("tablo.xlsx", "application/vnd.ms-excel", 10),
        file("bozuk.pdf", "application/pdf", null),
      ],
    };
    const result = await pickDocument({ kinds: ["pdf"], maxBytes: 10_000 });
    expect(result).toEqual({
      status: "picked",
      documents: [],
      rejected: [
        { name: "buyuk.pdf", reason: "tooLarge" },
        { name: "tablo.xlsx", reason: "wrongType" },
        { name: "bozuk.pdf", reason: "unreadable" },
      ],
    });
  });

  it("reads the type from the extension when the picker gives none", async () => {
    documentPicker.next = {
      status: "picked",
      files: [file("karar.PDF", null, 500)],
    };
    const result = await pickDocument({ kinds: ["pdf"] });
    expect(result.status === "picked" && result.documents[0]?.mimeType).toBe(
      "application/pdf"
    );
    expect(documentPicker.calls[0]?.allowMultiSelection).toBe(false);
  });

  it("passes a cancel and a failure through", async () => {
    expect(await pickDocument({ kinds: ["pdf"] })).toEqual({
      status: "cancelled",
    });
    documentPicker.next = {
      status: "failed",
      reason: "UNABLE_TO_OPEN_FILE_TYPE",
    };
    expect(await pickDocument({ kinds: ["image"] })).toEqual({
      status: "failed",
      reason: "UNABLE_TO_OPEN_FILE_TYPE",
    });
  });

  it("needs at least one kind", async () => {
    await expect(pickDocument({ kinds: [] })).rejects.toThrow(
      "at least one kind"
    );
  });
});
