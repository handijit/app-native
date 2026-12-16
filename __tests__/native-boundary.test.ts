import type * as ClipboardAdapter from "../lib/native/clipboard";
import type * as DocumentPickerAdapter from "../lib/native/document-picker";
import type * as KeychainAdapter from "../lib/native/keychain";
import type * as MmkvAdapter from "../lib/native/mmkv";
import type * as NetinfoAdapter from "../lib/native/netinfo";
import type * as PermissionsAdapter from "../lib/native/permissions";

// The adapters of lib/native/ against mocked native libraries: the one place the libraries'
// own APIs are checked (the rest of the suite mocks the adapters).
jest.unmock("../lib/native/clipboard");
jest.unmock("../lib/native/document-picker");
jest.unmock("../lib/native/keychain");
jest.unmock("../lib/native/mmkv");
jest.unmock("../lib/native/netinfo");
jest.unmock("../lib/native/permissions");

const mockKeychain = {
  ACCESSIBLE: {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: "AccessibleWhenUnlockedThisDeviceOnly",
  },
  STORAGE_TYPE: { AES_GCM_NO_AUTH: "KeystoreAESGCM_NoAuth" },
  setGenericPassword: jest.fn(),
  getGenericPassword: jest.fn(),
  resetGenericPassword: jest.fn(),
};
jest.mock("react-native-keychain", () => mockKeychain);

const mockStore = new Map<string, string>();
const mockCreateMMKV = jest.fn(() => ({
  getString: (key: string) => mockStore.get(key),
  set: (key: string, value: string) => mockStore.set(key, value),
  remove: (key: string) => mockStore.delete(key),
  contains: (key: string) => mockStore.has(key),
  getAllKeys: () => [...mockStore.keys()],
}));
jest.mock("react-native-mmkv", () => ({ createMMKV: mockCreateMMKV }));

const mockPick = jest.fn();
jest.mock("@react-native-documents/picker", () => ({
  pick: mockPick,
  types: { pdf: "application/pdf", images: "image/*" },
  errorCodes: { OPERATION_CANCELED: "OPERATION_CANCELED" },
  isErrorWithCode: (error: unknown) =>
    typeof error === "object" && error !== null && "code" in error,
}));

const mockSetString = jest.fn();
jest.mock("@react-native-clipboard/clipboard", () => ({
  __esModule: true,
  default: { setString: mockSetString },
}));

const mockAddEventListener = jest.fn();
jest.mock("@react-native-community/netinfo", () => ({
  __esModule: true,
  default: { addEventListener: mockAddEventListener },
}));

const mockPermissions = {
  check: jest.fn(async () => "denied"),
  request: jest.fn(async () => "granted"),
  checkNotifications: jest.fn(async () => ({
    status: "blocked",
    settings: {},
  })),
  requestNotifications: jest.fn(async () => ({
    status: "granted",
    settings: {},
  })),
  openSettings: jest.fn(async () => undefined),
};
jest.mock("react-native-permissions", () => mockPermissions);

/* eslint-disable @typescript-eslint/no-require-imports -- the adapters load after the mocks above */
const keychain = require("../lib/native/keychain") as typeof KeychainAdapter;
const mmkv = require("../lib/native/mmkv") as typeof MmkvAdapter;
const netinfo = require("../lib/native/netinfo") as typeof NetinfoAdapter;
const clipboardAdapter =
  require("../lib/native/clipboard") as typeof ClipboardAdapter;
const adapter =
  require("../lib/native/document-picker") as typeof DocumentPickerAdapter;
const permissions =
  require("../lib/native/permissions") as typeof PermissionsAdapter;
/* eslint-enable @typescript-eslint/no-require-imports */

describe("keychain adapter", () => {
  it("stores on this device only, while unlocked, never in iCloud", async () => {
    mockKeychain.setGenericPassword.mockResolvedValueOnce({ service: "s" });
    expect(await keychain.writeSecret("s", "v")).toBe(true);
    expect(mockKeychain.setGenericPassword).toHaveBeenCalledWith(
      "app-native",
      "v",
      {
        service: "s",
        accessible: "AccessibleWhenUnlockedThisDeviceOnly",
        storage: "KeystoreAESGCM_NoAuth",
        cloudSync: false,
      }
    );
    mockKeychain.setGenericPassword.mockResolvedValueOnce(false);
    expect(await keychain.writeSecret("s", "v")).toBe(false);
  });

  it("reads and removes by service", async () => {
    mockKeychain.getGenericPassword.mockResolvedValueOnce({ password: "v" });
    expect(await keychain.readSecret("s")).toBe("v");
    mockKeychain.getGenericPassword.mockResolvedValueOnce(false);
    expect(await keychain.readSecret("s")).toBeUndefined();
    await keychain.removeSecret("s");
    expect(mockKeychain.resetGenericPassword).toHaveBeenCalledWith({
      service: "s",
      cloudSync: false,
    });
  });
});

describe("mmkv adapter", () => {
  it("opens one instance per id and passes calls through", () => {
    const a = mmkv.openKeyValueBackend("a");
    expect(mmkv.openKeyValueBackend("a")).toBe(a);
    mmkv.openKeyValueBackend("b");
    expect(mockCreateMMKV).toHaveBeenCalledTimes(2);
    expect(mockCreateMMKV).toHaveBeenCalledWith({ id: "a" });
    a.set("k", "v");
    expect(a.getString("k")).toBe("v");
    expect(a.contains("k")).toBe(true);
    expect(a.getAllKeys()).toEqual(["k"]);
    a.remove("k");
    expect(a.contains("k")).toBe(false);
  });
});

describe("clipboard adapter", () => {
  it("puts plain text on the clipboard", () => {
    clipboardAdapter.setClipboardText("HD20260028");
    expect(mockSetString).toHaveBeenCalledWith("HD20260028");
  });
});

describe("netinfo adapter", () => {
  it("treats an unknown connection as online", () => {
    const unsubscribe = jest.fn();
    mockAddEventListener.mockImplementationOnce(
      (listener: (state: object) => void) => {
        listener({ isConnected: null });
        listener({ isConnected: false });
        listener({ isConnected: true });
        return unsubscribe;
      }
    );
    const seen: boolean[] = [];
    expect(netinfo.subscribeToConnectivity((online) => seen.push(online))).toBe(
      unsubscribe
    );
    expect(seen).toEqual([true, false, true]);
  });
});

describe("permissions adapter", () => {
  it("passes calls through and opens the application settings", async () => {
    expect(
      await permissions.checkPlatformPermission("ios.permission.CAMERA")
    ).toBe("denied");
    expect(
      await permissions.requestPlatformPermission("ios.permission.CAMERA")
    ).toBe("granted");
    expect(mockPermissions.request).toHaveBeenCalledWith(
      "ios.permission.CAMERA",
      undefined
    );
    expect(await permissions.checkNotificationPermission()).toBe("blocked");
    expect(await permissions.requestNotificationPermission(["alert"])).toBe(
      "granted"
    );
    expect(mockPermissions.requestNotifications).toHaveBeenCalledWith(
      ["alert"],
      undefined
    );
    await permissions.openApplicationSettings();
    expect(mockPermissions.openSettings).toHaveBeenCalledWith("application");
  });
});

describe("document picker adapter", () => {
  it("picks in import mode and keeps the fields an upload needs", async () => {
    mockPick.mockResolvedValueOnce([
      {
        uri: "file:///tmp/izin.pdf",
        name: "izin.pdf",
        type: "application/pdf",
        size: 10,
        error: null,
        nativeType: "com.adobe.pdf",
      },
    ]);
    expect(
      await adapter.pickFiles([adapter.DOCUMENT_TYPES.pdf], false)
    ).toEqual({
      status: "picked",
      files: [
        {
          uri: "file:///tmp/izin.pdf",
          name: "izin.pdf",
          type: "application/pdf",
          size: 10,
          error: null,
        },
      ],
    });
    expect(mockPick).toHaveBeenCalledWith({
      type: ["application/pdf"],
      allowMultiSelection: false,
      mode: "import",
    });
  });

  it("tells a cancel from a failure", async () => {
    mockPick.mockRejectedValueOnce({ code: "OPERATION_CANCELED" });
    expect(await adapter.pickFiles(["image/*"], true)).toEqual({
      status: "cancelled",
    });
    mockPick.mockRejectedValueOnce({ code: "UNABLE_TO_OPEN_FILE_TYPE" });
    expect(await adapter.pickFiles(["image/*"], true)).toEqual({
      status: "failed",
      reason: "UNABLE_TO_OPEN_FILE_TYPE",
    });
    mockPick.mockRejectedValueOnce(new Error("x"));
    expect((await adapter.pickFiles(["image/*"], true)).status).toBe("failed");
  });
});
