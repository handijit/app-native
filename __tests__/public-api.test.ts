import * as api from "../lib";

// The public API baseline (NPM_PACKAGE §22): a name that disappears is a breaking change.
const EXPECTED_EXPORTS = [
  // session
  "createSession",
  "useSession",
  // storage
  "createSecureStore",
  "createStorage",
  // query
  "createQueryClient",
  "isTransientError",
  // network
  "NetworkBanner",
  "useIsOnline",
  // clipboard
  "copyToClipboard",
  "useCopyToClipboard",
  // documents
  "OpenDocumentError",
  "openRemoteDocument",
  "pickDocument",
  // permissions
  "checkPermission",
  "openAppSettings",
  "requestPermission",
  "usePermission",
  // logger
  "consoleSink",
  "createLogger",
  "installGlobalErrorHandlers",
  "redact",
  "redactValue",
  // screens
  "AppLabelsProvider",
  "DEFAULT_APP_LABELS",
  "ErrorBoundary",
  "UpdateGate",
  "UpdateRequiredScreen",
  "useAppLabels",
  "useUpdatePolicy",
];

it("exports exactly the public API", () => {
  expect(Object.keys(api).sort()).toEqual([...EXPECTED_EXPORTS].sort());
});
