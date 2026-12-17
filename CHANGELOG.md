# Changelog

One section per version. Headings are `## [x.y.z] - date`: the publish workflow reads the section
of the version being released and uses it as the GitHub Release note.

## [Unreleased]

## [0.4.0] - 2026-12-17

### Added

- Documents: `openRemoteDocument({ url, headers, fileName, mimeType, timeoutMs, keepForMs })`
  downloads a file with the given headers (redirects not followed) into its own folder in the
  app's cache and opens it in the system viewer (QuickLook on iOS, an `ACTION_VIEW` intent through
  a `FileProvider` on Android); copies older than `keepForMs` (one day) are removed on later
  calls. Rejects with `OpenDocumentError` (`code`: `http` with `status`, `offline`, `timeout`,
  `noViewer`, `failed`). New peer: `react-native-blob-util` `^1.2.0`; the README lists the
  Android manifest entries to remove and the narrowed `provider_paths.xml`.

## [0.3.0] - 2026-12-16

### Added

- Documents: `pickDocument({ kinds, allowMultiple, maxBytes })` opens the system document picker
  for PDF files and/or images and returns each chosen file checked (type and size), or in
  `rejected` with the reason. New peer: `@react-native-documents/picker` `^12.1.0`.

## [0.2.0] - 2026-12-16

### Added

- Clipboard: `copyToClipboard(text)` (plain text; empty text is not copied) and
  `useCopyToClipboard({ resetAfterMs })` (`copy`, and `copiedText` for a short "Kopyalandı"
  state). New peer: `@react-native-clipboard/clipboard` `^1.17.0`.

## [0.1.1] - 2026-12-15

### Fixed

- The `@handijitcom/ui-native` peer range accepts every 0.x minor (`>=0.1.0 <1.0.0`); `^0.1.0`
  rejected 0.2 and later, so apps on a newer ui-native could not install.

## [0.1.0] - 2026-12-15

### Added

- Session: `createSession` (access token in memory, rotating refresh token in the
  Keychain/Keystore, single-flight `refresh`, sign-out that clears secure storage, the user's MMKV
  namespace and the query cache, a bearer `transport` for `@handijitcom/api-client`) and
  `useSession`.
- Storage: `createStorage` (typed JSON values in an MMKV namespace, versioned migrations) and
  `createSecureStore`.
- Query: `createQueryClient` (NetInfo online state, AppState focus, transient-only retries) and
  `isTransientError`.
- Network: `useIsOnline` and `NetworkBanner`.
- Permissions: `requestPermission`, `checkPermission`, `openAppSettings`, `usePermission`.
- Logger: `createLogger`, `consoleSink`, `redact`, `redactValue`, `installGlobalErrorHandlers`.
- Screens: `ErrorBoundary`, `UpdateGate`, `UpdateRequiredScreen`, `useUpdatePolicy`,
  `AppLabelsProvider`, `useAppLabels`, `DEFAULT_APP_LABELS`.

[0.4.0]: https://github.com/handijit/app-native/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/handijit/app-native/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/handijit/app-native/compare/v0.1.1...v0.2.0
[0.1.1]: https://github.com/handijit/app-native/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/handijit/app-native/releases/tag/v0.1.0
