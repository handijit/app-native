# @handijitcom/app-native

The foundation every Han Dijit React Native app repeats: a bearer-token session with the refresh
token in the Keychain/Keystore, typed MMKV storage, a TanStack Query client wired to NetInfo and
AppState, permission requests, a redacting logger with global error hooks, a root error boundary,
a forced-update gate, an offline banner, the system document picker and opening a private PDF in
the system viewer.

- Bare React Native 0.89, New Architecture, Hermes. No Expo.
- Zero runtime dependencies. Every native library is a peer the app installs, and the package
  touches each one through a single adapter file (`lib/native/`).
- Hermes-safe: no WebCrypto, no `Intl`.
- Default Turkish screen texts, all replaceable with `AppLabelsProvider` (and ui-native's
  `LabelsProvider` for the shared ones).

## Install

```sh
npm install @handijitcom/app-native \
  @handijitcom/api-client zod \
  @handijitcom/ui-native react-native-svg react-native-safe-area-context \
  @tanstack/react-query \
  react-native-keychain \
  react-native-mmkv react-native-nitro-modules \
  @react-native-community/netinfo \
  @react-native-clipboard/clipboard \
  @react-native-documents/picker \
  react-native-blob-util \
  react-native-permissions
cd ios && bundle exec pod install
```

| Peer                                | Range              | Used for                          |
| ----------------------------------- | ------------------ | --------------------------------- |
| `react`                             | `>=19.2 <20`       | hooks, components                 |
| `react-native`                      | `>=0.89.0 <0.90.0` | AppState, Linking, components     |
| `@handijitcom/api-client`           | `^1.1.0`           | error model, update policy        |
| `@handijitcom/ui-native`            | `^0.1.0`           | error, update and offline screens |
| `@tanstack/react-query`             | `^5.108.0`         | query client, update policy query |
| `react-native-keychain`             | `^11.0.0`          | refresh token, secure store       |
| `react-native-mmkv`                 | `^4.3.0`           | typed storage, install mark       |
| `@react-native-community/netinfo`   | `^12.0.0`          | online state                      |
| `react-native-permissions`          | `^5.7.0`           | permission requests               |
| `@react-native-clipboard/clipboard` | `^1.17.0`          | copying codes                     |
| `@react-native-documents/picker`    | `^12.1.0`          | picking PDF and image documents   |
| `react-native-blob-util`            | `^1.2.0`           | opening downloaded documents      |

`react-native-permissions` needs its iOS handlers set up in the `Podfile`
(`setup_permissions([...])`) and the matching `NS*UsageDescription` texts; Android needs the
permissions in `AndroidManifest.xml`. `zod` and `react-native-nitro-modules` are the peers of
`@handijitcom/api-client` and `react-native-mmkv`.

## Quick start

```tsx
// src/app/foundation.ts: one of each per app, created at module level.
import { createApiClient } from "@handijitcom/api-client";
import {
  createLogger,
  createQueryClient,
  createSession,
  createStorage,
  installGlobalErrorHandlers,
} from "@handijitcom/app-native";
import { z } from "zod";

export const logger = createLogger();
installGlobalErrorHandlers({ logger });

export const queryClient = createQueryClient();
export const userStorage = createStorage<{ lastOrderId: string }>({
  namespace: "user",
});

const tokens = z.object({ accessToken: z.string(), refreshToken: z.string() });

export const session = createSession({
  // The app's own refresh request: anonymous, so it never waits on the refresh it serves.
  refresh: (refreshToken) =>
    api.request({
      method: "POST",
      path: "/auth/refresh",
      body: { refreshToken },
      auth: false,
      schema: tokens,
    }),
  revoke: (refreshToken) =>
    api.request({
      method: "POST",
      path: "/auth/logout",
      body: { refreshToken },
      auth: false,
    }),
  queryClient,
  userStorage,
  logger: logger.child("session"),
});

export const api = createApiClient({
  baseUrl: "https://api.example.com",
  transport: session.transport,
});
```

```tsx
// src/app/App.tsx
import {
  ErrorBoundary,
  NetworkBanner,
  UpdateGate,
} from "@handijitcom/app-native";
import { ThemeProvider, ToastHub } from "@handijitcom/ui-native";
import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect } from "react";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { api, logger, queryClient, session } from "./foundation";

const STORE_URL = Platform.select({
  ios: "https://apps.apple.com/app/id0000000000",
  default: "https://play.google.com/store/apps/details?id=com.example.app",
});

export const App = () => {
  useEffect(() => {
    void session.restore();
  }, []);
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ErrorBoundary logger={logger}>
          <QueryClientProvider client={queryClient}>
            <ToastHub>
              <UpdateGate
                client={api}
                path="/api/public/products/my-app/update-policy"
                query={{ os: Platform.OS }}
                currentVersion={APP_VERSION}
                storeUrl={STORE_URL}
                logger={logger}
              >
                <NetworkBanner />
                <Navigation />
              </UpdateGate>
            </ToastHub>
          </QueryClientProvider>
        </ErrorBoundary>
      </ThemeProvider>
    </SafeAreaProvider>
  );
};
```

The order matters: `ThemeProvider` above `ErrorBoundary` (the error screen is drawn with
ui-native), `ErrorBoundary` above everything that can fail, `QueryClientProvider` above
`UpdateGate` (the policy is a query).

## Session

| Export                             | Notes                                                                                                                                              |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createSession(opts)`              | `refresh(refreshToken)` (required, the app's request), `revoke`, `queryClient`, `userStorage`, `onSignOut(reason)`, `service`, `logger`            |
| `session.restore()`                | at start: `signedIn` when a refresh token is stored, else `signedOut`; no request (the first API call refreshes)                                   |
| `session.signIn(t)`                | `{ accessToken, refreshToken }` from the sign-in flow                                                                                              |
| `session.refresh()`                | single flight; `true` renewed, `false` no session or **rejected** (400/401/403 → signed out); network, timeout and 5xx reject and keep the session |
| `session.signOut()`                | revokes in the background, then clears the Keychain item, `userStorage`, the query cache                                                           |
| `session.transport`                | `{ type: "bearer", getAccessToken, refresh }` for `createApiClient`                                                                                |
| `session.getState()` / `subscribe` | `{ status: "signedOut" \| "restoring" \| "signedIn", isPersistent }`                                                                               |
| `useSession(session)`              | the state, re-rendering on change                                                                                                                  |

- The access token lives in memory only. The refresh token is stored with
  `WHEN_UNLOCKED_THIS_DEVICE_ONLY` (iOS, never synced to iCloud) and AES-GCM in the Keystore
  without a biometric prompt (Android). If the device refuses to store it, the session lives in
  memory only (`isPersistent: false`); it is never written in plain text.
- Keychain items survive an uninstall on iOS. The first `restore()` after an install (no MMKV
  mark yet) deletes any refresh token it finds, so a reinstall never resumes an old session.
- A refresh or sign-in that a sign-out overtakes is dropped; it never brings an ended session back.

## Storage

| Export                                  | Notes                                                                                                       |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `createStorage<S>(opts)`                | `namespace` (required), `id` (MMKV instance, `"app"`), `version` (1), `migrate(fromVersion, raw)`           |
| `storage.get/set/remove/has/keys/clear` | typed by `S`; values are JSON; an unreadable value reads as `undefined`; `clear` empties only the namespace |
| `createSecureStore(opts)`               | `get(key)`, `set(key, value)` → `false` when unavailable, `remove(key)` → `false` when it failed            |

Migrations run synchronously when the store is created: a fresh namespace is marked with
`version`; data without a mark migrates from 0; a stored version below `version` migrates from it;
the mark moves only after `migrate` returns (a throwing migration runs again next start); a stored
version above `version` (an older build) is left untouched. Never put secrets in MMKV.

## Query client

| Export                    | Notes                                                                                   |
| ------------------------- | --------------------------------------------------------------------------------------- |
| `createQueryClient(opts)` | `onlineManager` ← NetInfo, `focusManager` ← AppState; `defaultOptions` merged per group |
| `isTransientError(error)` | `network` or `timeout` `ApiError`                                                       |

Queries retry at most twice and only after a transient error; mutations never retry. The
api-client already retries a `GET` after a network failure, so this is the one outer layer.
An unknown connection (`isConnected: null`) counts as online.

## Network

| Export          | Notes                                                                  |
| --------------- | ---------------------------------------------------------------------- |
| `useIsOnline()` | `true` until NetInfo answers, then `isConnected !== false`             |
| `NetworkBanner` | ui-native's `OfflineBanner` (same props) while offline, nothing online |

## Clipboard

| Export                                 | Notes                                                                                  |
| -------------------------------------- | -------------------------------------------------------------------------------------- |
| `copyToClipboard(text)`                | plain text to the system clipboard; `false` (nothing copied) for empty text            |
| `useCopyToClipboard({ resetAfterMs })` | `{ copy, copiedText }`; `copiedText` is the last copied text for `resetAfterMs` (2000) |

The system does not announce a copy everywhere: the app shows its own "Kopyalandı" (a toast, or
the button's label while `copiedText` matches).

## Documents

| Export                                             | Notes                                                                                                       |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `pickDocument({ kinds, allowMultiple, maxBytes })` | the system picker for `"pdf"` and/or `"image"`; `picked` (`documents`, `rejected`), `cancelled` or `failed` |

The picker is the system's (Files on iOS, the Storage Access Framework on Android): no permission
is asked and nothing is declared in `Info.plist` or the manifest. A picked file comes back with
`uri`, `name`, `mimeType` and `size`; its `uri` goes into `FormData` or `fetch` for an upload. A
file of another type, larger than `maxBytes` or unreadable is in `rejected` with its reason
(`wrongType`, `tooLarge`, `unreadable`), so the app can say why. Tests mock
`lib/native/document-picker` like the other native wrappers.

### Opening a remote document

```ts
import { OpenDocumentError, openRemoteDocument } from "@handijitcom/app-native";

try {
  await openRemoteDocument({
    url: `${apiBase}/api/applications/${id}/documents/${documentId}/file`,
    headers: { Authorization: `Bearer ${session.getAccessToken() ?? ""}` },
    fileName: document.name,
  });
} catch (error) {
  if (error instanceof OpenDocumentError)
    showToast(messageFor(error.code, error.status));
  else throw error;
}
```

| Option      | Type                     | Default           | Notes                                                            |
| ----------- | ------------------------ | ----------------- | ---------------------------------------------------------------- |
| `url`       | `string`                 | required          | http(s) only; anything else is a `TypeError`                     |
| `headers`   | `Record<string, string>` | `{}`              | sent to `url` only (redirects are not followed); never logged    |
| `fileName`  | `string`                 | required          | the name the viewer shows; made safe, the type's extension added |
| `mimeType`  | `string`                 | `application/pdf` | picks the viewer on Android                                      |
| `timeoutMs` | `number`                 | `60000`           | out of range (`NaN`, `<= 0`) → the default                       |
| `keepForMs` | `number`                 | one day           | older copies are removed on a later call                         |

The file is downloaded into its own folder under `<cache>/app-native-documents/` and opened in the
system viewer: QuickLook's full-screen preview on iOS (share and print included), the default app
for the type on Android (an `ACTION_VIEW` intent through react-native-blob-util's `FileProvider`).
Copies stay while the viewer may read them and are removed by a later call once older than
`keepForMs`; the system may also clear the cache.

An access token can expire between the screen's load and the tap: on `http` 401, refresh the
session (`await session.refresh()`) and call once more with the new token.

It rejects with `OpenDocumentError` and a `code`:

| `code`     | When                                                                         |
| ---------- | ---------------------------------------------------------------------------- |
| `http`     | the server answered outside 2xx (also a redirect); `status` holds it         |
| `offline`  | no connection (`ENOTFOUND`, `ECONNREFUSED`, `ECONNRESET`, `ENETUNREACH`)     |
| `timeout`  | the download took longer than `timeoutMs`                                    |
| `noViewer` | Android has no app for the type                                              |
| `failed`   | anything else (storage, TLS, the viewer); the message holds no URL or header |

**Android setup.** react-native-blob-util's manifest brings storage permissions, a wake lock, a
DownloadManager receiver and a `FileProvider` that shares the whole external, files and cache
directories. `openRemoteDocument` needs only the provider, and only for its cache folder. In the
app's `AndroidManifest.xml` (with `xmlns:tools="http://schemas.android.com/tools"`):

```xml
<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" tools:node="remove" />
<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" tools:node="remove" />
<uses-permission android:name="android.permission.WAKE_LOCK" tools:node="remove" />
<uses-permission android:name="android.permission.DOWNLOAD_WITHOUT_NOTIFICATION" tools:node="remove" />
<application>
  <receiver android:name="com.ReactNativeBlobUtil.ReactNativeBlobUtilBackgroundReceiver" tools:node="remove" />
</application>
```

and `android/app/src/main/res/xml/provider_paths.xml`, which replaces the library's file of the
same name:

```xml
<paths>
  <cache-path name="documents" path="app-native-documents/" />
</paths>
```

Keep `ACCESS_NETWORK_STATE` (NetInfo needs it). iOS needs nothing in `Info.plist`.

## Permissions

| Export                                                     | Notes                                                                                      |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `requestPermission(p, { rationale, notificationOptions })` | asks only when the system still can; `"granted" \| "denied" \| "blocked" \| "unavailable"` |
| `checkPermission(p)`                                       | the same result, never asking                                                              |
| `openAppSettings()`                                        | the way back from `blocked`                                                                |
| `usePermission(p, options)`                                | `{ status, request, openSettings }`; checks on mount and on every return to the foreground |

`p` is a react-native-permissions name, type-checked as a string (`"ios.permission.CAMERA"`,
`"android.permission.CAMERA"`), or `"notifications"`. iOS limited photo access counts as granted.
Ask at the moment the feature is used, never at launch.

## Logger

| Export                                                             | Notes                                                                                                                          |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `createLogger({ level, sink, scope, includeDetails })`             | `debug` · `info` · `warn` · `error` and `child(name)`; dev: `debug`, console, details; production: `warn`, no sink, no details |
| `LogSink`                                                          | `(entry: LogEntry) => void`; a throwing sink loses its line only. A file sink can be added behind it                           |
| `consoleSink`                                                      | the development default                                                                                                        |
| `redact(text)`                                                     | masks JWTs, `Bearer`/`Basic` credentials, `token=`/`password:`-style pairs, e-mails, IBANs, phone numbers                      |
| `redactValue(value)`                                               | the same over a value; keys named like secrets or personal data become `"[redacted]"`; errors keep name, message, stack, cause |
| `installGlobalErrorHandlers({ logger, onError, trackRejections })` | returns `{ isHandlingErrors, isTrackingRejections, uninstall }`                                                                |

Write log messages in English. Phone masking covers `+` numbers and Turkish 10-digit numbers;
a 10-digit identifier starting with 2–5 is masked too (safety over fidelity).

`installGlobalErrorHandlers`:

- **Verified (unit tests against the documented shapes):** it sets
  `ErrorUtils.setGlobalHandler` and chains to the handler set before, so React Native still shows
  LogBox in development and crashes on a fatal error in production; `uninstall` puts the previous
  one back.
- **Unhandled rejections:** React Native 0.89 enables Hermes's tracker
  (`HermesInternal.enablePromiseRejectionTracker`) **in development only**. This package enables it
  in production builds (`trackRejections` default) and leaves development to React Native's
  LogBox. Where the engine does not expose the function, `isTrackingRejections` is `false`.
- **Not verified yet:** that Hermes V1 in a release build of RN 0.89 exposes the tracker and calls
  `onUnhandled`. Check it on the first app on a real device (throw in an un-awaited `async`
  function and look for "Unhandled promise rejection" from your sink).

## Screens

| Export                                                    | Notes                                                                                                                          |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `ErrorBoundary`                                           | `logger`, `onError(error, componentStack)`, `fallback({ error, reset })`; default: `EmptyState` error tone with "Yeniden dene" |
| `UpdateGate`                                              | `client`, `path`, `currentVersion`, `query`, `staleTime` (15 min), `storeUrl`, `logger`; blocks only on `update-required`      |
| `useUpdatePolicy(opts)`                                   | `"checking" \| "unknown" \| "up-to-date" \| "update-available" \| "update-required"`                                           |
| `UpdateRequiredScreen`                                    | `storeUrl`, `logger`; "Güncelleme gerekli" with a button that opens the store; says so if it cannot                            |
| `AppLabelsProvider`, `useAppLabels`, `DEFAULT_APP_LABELS` | the texts of the screens above                                                                                                 |

If the policy cannot be read the app keeps running (`unknown`). The policy is read again on the
next return to the foreground after `staleTime`. Raise the minimum version only after that
version is live in both stores.

| Label               | Default                                                                     |
| ------------------- | --------------------------------------------------------------------------- |
| `errorTitle`        | Bir sorun oluştu                                                            |
| `errorDescription`  | Bu ekran açılamadı. Yeniden deneyin; sorun sürerse uygulamayı kapatıp açın. |
| `updateTitle`       | Güncelleme gerekli                                                          |
| `updateDescription` | Bu sürüm artık desteklenmiyor. Devam etmek için uygulamayı güncelleyin.     |
| `updateAction`      | Güncelle                                                                    |
| `updateStoreFailed` | Mağaza açılamadı. Uygulamayı App Store ya da Google Play'den güncelleyin.   |

## Testing an app

The package's own tests mock its `lib/native/` adapters; an app's Jest tests mock the native
libraries the way their packages document (`react-native-mmkv` has a built-in mock in Jest,
`react-native-permissions/mock`, `@react-native-community/netinfo/jest/netinfo-mock.js`,
`react-native-keychain` needs a small manual mock).

## Development

```sh
npm install
npm run verify   # lint + Prettier, typecheck, Jest with coverage, build, build checks, size, publint + attw
```

Tests run on Jest with `@react-native/jest-preset` and React Native Testing Library 14 (the
approved exception to Vitest for React Native packages). Native libraries are reached only
through `lib/native/` (an ESLint rule); each adapter has one mock in `__tests__/mocks/`, and
`native-boundary.test.ts` checks the adapters against mocked libraries.

## Releasing

1. Add a `## [x.y.z] - date` section to `CHANGELOG.md`.
2. Bump `version` in `package.json`.
3. Push to `master`. `publish.yml` verifies, publishes with provenance, tags `v<version>` and
   creates the GitHub Release.

## License

[MIT](./LICENSE) © Han Dijit
