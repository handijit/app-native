# Changelog

One section per version. Headings are `## [x.y.z] - date`: the publish workflow reads the section
of the version being released and uses it as the GitHub Release note.

## [Unreleased]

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

[0.1.0]: https://github.com/handijit/app-native/releases/tag/v0.1.0
