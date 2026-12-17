import { OpenDocumentError, openRemoteDocument } from "../lib";

import { makeDirectory as nativeMakeDirectory } from "../lib/native/blob-util";

import { blobUtil } from "./mocks/blob-util.mock";

const URL = "https://api.example.com/api/applications/1/documents/2/file";
const AUTH = { Authorization: "Bearer token" };

const rejection = async (
  promise: Promise<void>
): Promise<OpenDocumentError> => {
  const error: unknown = await promise.then(
    () => undefined,
    (reason: unknown) => reason
  );
  if (!(error instanceof OpenDocumentError)) throw new Error("did not reject");
  return error;
};

describe("openRemoteDocument", () => {
  it("downloads with the headers into its own cache folder and opens the file", async () => {
    await openRemoteDocument({
      url: URL,
      headers: AUTH,
      fileName: "Faaliyet belgesi",
    });
    expect(blobUtil.downloads).toHaveLength(1);
    const [download] = blobUtil.downloads;
    expect(download?.url).toBe(URL);
    expect(download?.headers).toEqual(AUTH);
    expect(download?.timeoutMs).toBe(60_000);
    expect(download?.path).toMatch(
      /^\/cache\/app-native-documents\/[0-9a-z]+-[0-9a-z]+\/Faaliyet belgesi\.pdf$/
    );
    expect(blobUtil.directories).toContain("/cache/app-native-documents");
    expect(blobUtil.opened).toEqual([
      { path: download?.path, mimeType: "application/pdf" },
    ]);
  });

  it("gives every call its own folder", async () => {
    await openRemoteDocument({ url: URL, fileName: "a.pdf" });
    await openRemoteDocument({ url: URL, fileName: "a.pdf" });
    const [first, second] = blobUtil.downloads.map((d) => d.path);
    expect(first).not.toBe(second);
    expect(blobUtil.downloads[0]?.headers).toEqual({});
  });

  it("makes the name safe and adds the type's extension once", async () => {
    const names = [
      ["../../etc/passwd", "application/pdf", "passwd.pdf"],
      ["izin.PDF", "application/pdf", "izin.PDF"],
      ["   ", "application/pdf", "belge.pdf"],
      ["a\u0000b:c", "image/png", "a-b-c.png"],
      ["foto", "image/x-unknown", "foto"],
      ["x".repeat(150), "application/pdf", `${"x".repeat(100)}.pdf`],
    ] as const;
    for (const [fileName, mimeType] of names)
      await openRemoteDocument({ url: URL, fileName, mimeType });
    expect(blobUtil.downloads.map((d) => d.path.split("/").pop())).toEqual(
      names.map(([, , expected]) => expected)
    );
    expect(blobUtil.opened.map((o) => o.mimeType)).toEqual(
      names.map(([, mimeType]) => mimeType)
    );
  });

  it("removes copies older than keepForMs and keeps the newer ones", async () => {
    const now = Date.now();
    blobUtil.entries = [
      { path: "/cache/app-native-documents/old", lastModified: now - 10_000 },
      { path: "/cache/app-native-documents/new", lastModified: now - 10 },
    ];
    await openRemoteDocument({ url: URL, fileName: "a", keepForMs: 5_000 });
    expect(blobUtil.removed).toEqual(["/cache/app-native-documents/old"]);
  });

  it("falls back to the defaults for timeouts and ages out of range", async () => {
    blobUtil.entries = [
      {
        path: "/cache/app-native-documents/hour",
        lastModified: Date.now() - 60 * 60 * 1000,
      },
    ];
    await openRemoteDocument({
      url: URL,
      fileName: "a",
      timeoutMs: Number.NaN,
      keepForMs: -1,
    });
    expect(blobUtil.downloads[0]?.timeoutMs).toBe(60_000);
    expect(blobUtil.removed).toEqual([]);
  });

  it("rejects an http status, removes what was written and opens nothing", async () => {
    blobUtil.nextDownload = { status: "done", httpStatus: 401 };
    const error = await rejection(
      openRemoteDocument({ url: URL, headers: AUTH, fileName: "a" })
    );
    expect(error.code).toBe("http");
    expect(error.status).toBe(401);
    expect(error.name).toBe("OpenDocumentError");
    expect(error.message).toBe("openRemoteDocument: http 401");
    expect(error.message).not.toContain("token");
    const folder = blobUtil.downloads[0]?.path
      .split("/")
      .slice(0, -1)
      .join("/");
    expect(blobUtil.removed).toEqual([folder]);
    expect(blobUtil.opened).toEqual([]);
    blobUtil.nextDownload = { status: "done", httpStatus: 302 };
    expect(
      (await rejection(openRemoteDocument({ url: URL, fileName: "a" }))).status
    ).toBe(302);
  });

  it.each([
    ["ENOTFOUND", "offline"],
    ["ECONNREFUSED", "offline"],
    ["ECONNRESET", "offline"],
    ["ENETUNREACH", "offline"],
    ["ETIMEDOUT", "timeout"],
    ["ESSL", "failed"],
  ])("tells %s apart as %s", async (code, expected) => {
    blobUtil.nextDownload = { status: "failed", code };
    const error = await rejection(
      openRemoteDocument({ url: URL, fileName: "a" })
    );
    expect(error.code).toBe(expected);
    expect(error.status).toBeUndefined();
    expect(error.message).toBe(`openRemoteDocument: ${expected}`);
    expect(blobUtil.removed).toHaveLength(1);
  });

  it("says when no app can show the type", async () => {
    blobUtil.nextOpen = { status: "failed", code: "ENOAPP" };
    expect(
      (await rejection(openRemoteDocument({ url: URL, fileName: "a" }))).code
    ).toBe("noViewer");
    blobUtil.nextOpen = { status: "failed", code: "EUNSPECIFIED" };
    expect(
      (await rejection(openRemoteDocument({ url: URL, fileName: "a" }))).code
    ).toBe("failed");
  });

  it("fails when the cache folder cannot be made", async () => {
    blobUtil.failMakeDirectory = true;
    expect(
      (await rejection(openRemoteDocument({ url: URL, fileName: "a" }))).code
    ).toBe("failed");
    expect(blobUtil.downloads).toEqual([]);
  });

  it("fails when the call's own folder cannot be made", async () => {
    const makeDirectory = jest.mocked(nativeMakeDirectory);
    makeDirectory.mockResolvedValueOnce(undefined);
    makeDirectory.mockRejectedValueOnce(new Error("ENOSPC"));
    expect(
      (await rejection(openRemoteDocument({ url: URL, fileName: "a" }))).code
    ).toBe("failed");
    expect(blobUtil.downloads).toEqual([]);
  });

  it("refuses a url that is not http(s)", async () => {
    for (const url of [
      "file:///etc/hosts",
      "javascript:alert(1)",
      "/api/x",
      "",
    ])
      await expect(openRemoteDocument({ url, fileName: "a" })).rejects.toThrow(
        TypeError
      );
    expect(blobUtil.downloads).toEqual([]);
    await openRemoteDocument({ url: "http://10.0.2.2:8080/f", fileName: "a" });
    expect(blobUtil.downloads).toHaveLength(1);
  });
});
