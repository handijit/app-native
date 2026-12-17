// The public API. Holds no logic; the list below IS the contract (public-api.test.ts).

// --- session ---
import createSession from "./session/create-session";
import type { Session, SessionOptions } from "./session/create-session";
import type {
  SessionState,
  SessionStatus,
  SessionTokens,
  SignOutReason,
} from "./session/session.types";
import useSession from "./session/use-session";
// --- storage ---
import createSecureStore from "./storage/create-secure-store";
import type {
  SecureStore,
  SecureStoreOptions,
} from "./storage/create-secure-store";
import createStorage from "./storage/create-storage";
import type {
  RawStorage,
  Storage,
  StorageMigration,
  StorageOptions,
  StorageSchema,
} from "./storage/create-storage";
import type { JsonValue } from "./types/json";
// --- query ---
import createQueryClient from "./query/create-query-client";
import type { CreateQueryClientOptions } from "./query/create-query-client";
import isTransientError from "./query/is-transient-error";
// --- network ---
import { NetworkBanner } from "./network/NetworkBanner";
import type { NetworkBannerProps } from "./network/NetworkBanner";
import useIsOnline from "./network/use-is-online";
// --- clipboard ---
import copyToClipboard from "./clipboard/copy-to-clipboard";
import useCopyToClipboard from "./clipboard/use-copy-to-clipboard";
import type {
  UseCopyToClipboardOptions,
  UseCopyToClipboardResult,
} from "./clipboard/use-copy-to-clipboard";
// --- documents ---
import openRemoteDocument, {
  OpenDocumentError,
} from "./documents/open-remote-document";
import type {
  OpenDocumentErrorCode,
  OpenRemoteDocumentOptions,
} from "./documents/open-remote-document";
import pickDocument from "./documents/pick-document";
import type {
  DocumentKind,
  PickDocumentOptions,
  PickDocumentResult,
  PickedDocument,
  RejectedDocument,
} from "./documents/pick-document";
// --- permissions ---
import {
  checkPermission,
  openAppSettings,
  requestPermission,
} from "./permissions/request-permission";
import type {
  AppPermission,
  PermissionResult,
  RequestPermissionOptions,
} from "./permissions/request-permission";
import usePermission from "./permissions/use-permission";
import type { UsePermissionResult } from "./permissions/use-permission";
// --- logger ---
import consoleSink from "./logger/console-sink";
import createLogger from "./logger/create-logger";
import type { Logger, LoggerOptions } from "./logger/create-logger";
import installGlobalErrorHandlers from "./logger/install-global-error-handlers";
import type {
  GlobalErrorHandlers,
  GlobalErrorHandlersOptions,
  UncaughtErrorSource,
} from "./logger/install-global-error-handlers";
import type { LogEntry, LogLevel, LogSink } from "./logger/log.types";
import redact from "./logger/redact";
import redactValue from "./logger/redact-value";
// --- screens ---
import { ErrorBoundary } from "./components/ErrorBoundary";
import type {
  ErrorBoundaryFallbackProps,
  ErrorBoundaryProps,
} from "./components/ErrorBoundary";
import { UpdateGate } from "./components/UpdateGate";
import type { UpdateGateProps } from "./components/UpdateGate";
import { UpdateRequiredScreen } from "./components/UpdateRequiredScreen";
import type { UpdateRequiredScreenProps } from "./components/UpdateRequiredScreen";
import { AppLabelsProvider, useAppLabels } from "./labels/AppLabelsProvider";
import type { AppLabelsProviderProps } from "./labels/AppLabelsProvider";
import { DEFAULT_APP_LABELS } from "./labels/labels";
import type { AppLabels } from "./labels/labels";
import useUpdatePolicy from "./update/use-update-policy";
import type {
  UpdatePolicyStatus,
  UseUpdatePolicyOptions,
} from "./update/use-update-policy";

export {
  AppLabelsProvider,
  DEFAULT_APP_LABELS,
  ErrorBoundary,
  NetworkBanner,
  UpdateGate,
  UpdateRequiredScreen,
  checkPermission,
  consoleSink,
  copyToClipboard,
  createLogger,
  createQueryClient,
  createSecureStore,
  createSession,
  createStorage,
  installGlobalErrorHandlers,
  isTransientError,
  openAppSettings,
  redact,
  redactValue,
  requestPermission,
  useAppLabels,
  useCopyToClipboard,
  openRemoteDocument,
  OpenDocumentError,
  pickDocument,
  useIsOnline,
  usePermission,
  useSession,
  useUpdatePolicy,
};
export type {
  AppLabels,
  AppLabelsProviderProps,
  AppPermission,
  CreateQueryClientOptions,
  ErrorBoundaryFallbackProps,
  ErrorBoundaryProps,
  GlobalErrorHandlers,
  GlobalErrorHandlersOptions,
  JsonValue,
  LogEntry,
  LogLevel,
  LogSink,
  Logger,
  LoggerOptions,
  NetworkBannerProps,
  PermissionResult,
  RawStorage,
  RequestPermissionOptions,
  SecureStore,
  SecureStoreOptions,
  Session,
  SessionOptions,
  SessionState,
  SessionStatus,
  SessionTokens,
  SignOutReason,
  Storage,
  StorageMigration,
  StorageOptions,
  StorageSchema,
  UncaughtErrorSource,
  UpdateGateProps,
  UpdatePolicyStatus,
  UpdateRequiredScreenProps,
  UseCopyToClipboardOptions,
  UseCopyToClipboardResult,
  UseUpdatePolicyOptions,
  DocumentKind,
  OpenDocumentErrorCode,
  OpenRemoteDocumentOptions,
  PickDocumentOptions,
  PickDocumentResult,
  PickedDocument,
  RejectedDocument,
  UsePermissionResult,
};
