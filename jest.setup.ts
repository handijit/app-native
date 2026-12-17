// react-native-safe-area-context ships a Jest mock for its native module (ui-native needs it).
import mockSafeAreaContext from "react-native-safe-area-context/jest/mock";

import { resetBlobUtil } from "./__tests__/mocks/blob-util.mock";
import { resetClipboard } from "./__tests__/mocks/clipboard.mock";
import { resetDocumentPicker } from "./__tests__/mocks/document-picker.mock";
import { resetKeychain } from "./__tests__/mocks/keychain.mock";
import { resetMmkv } from "./__tests__/mocks/mmkv.mock";
import { resetNetInfo } from "./__tests__/mocks/netinfo.mock";
import { resetPermissions } from "./__tests__/mocks/permissions.mock";

jest.mock("react-native-safe-area-context", () => mockSafeAreaContext);

// The native boundary: one mock per wrapper (REACT_NATIVE_APP §16). Tests never reach the
// native libraries; native-boundary.test.ts checks the wrappers against mocked libraries.
jest.mock("./lib/native/blob-util", () =>
  jest.requireActual("./__tests__/mocks/blob-util.mock")
);
jest.mock("./lib/native/clipboard", () =>
  jest.requireActual("./__tests__/mocks/clipboard.mock")
);
jest.mock("./lib/native/document-picker", () =>
  jest.requireActual("./__tests__/mocks/document-picker.mock")
);
jest.mock("./lib/native/keychain", () =>
  jest.requireActual("./__tests__/mocks/keychain.mock")
);
jest.mock("./lib/native/mmkv", () =>
  jest.requireActual("./__tests__/mocks/mmkv.mock")
);
jest.mock("./lib/native/netinfo", () =>
  jest.requireActual("./__tests__/mocks/netinfo.mock")
);
jest.mock("./lib/native/permissions", () =>
  jest.requireActual("./__tests__/mocks/permissions.mock")
);

beforeEach(() => {
  resetBlobUtil();
  resetClipboard();
  resetDocumentPicker();
  resetKeychain();
  resetMmkv();
  resetNetInfo();
  resetPermissions();
});
