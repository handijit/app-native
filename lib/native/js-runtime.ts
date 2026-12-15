// The JavaScript runtime's own hooks: React Native's ErrorUtils, Hermes's internals and the
// __DEV__ flag. Read through globalThis so the package does not lean on React Native's global
// type declarations, and kept in this file so tests replace them in one place.

/** React Native's global error handler. */
export type GlobalErrorHandler = (error: unknown, isFatal?: boolean) => void;

/** The options of the rejection tracker Hermes takes (the `promise` package's shape). */
export type RejectionTrackerOptions = {
  allRejections: boolean;
  onUnhandled: (id: number, rejection: unknown) => void;
  onHandled: (id: number) => void;
};

type ErrorUtilsLike = {
  getGlobalHandler: () => GlobalErrorHandler;
  setGlobalHandler: (handler: GlobalErrorHandler) => void;
};

type RuntimeGlobals = {
  __DEV__?: unknown;
  ErrorUtils?: ErrorUtilsLike;
  HermesInternal?: {
    enablePromiseRejectionTracker?: (options: RejectionTrackerOptions) => void;
  } | null;
};

const runtime = (): RuntimeGlobals => globalThis as RuntimeGlobals;

/** Whether this is a development build (`__DEV__`); a missing flag counts as production. */
export const isDevelopment = (): boolean => runtime().__DEV__ === true;

/** React Native's ErrorUtils, or `undefined` outside React Native. */
export const getErrorUtils = (): ErrorUtilsLike | undefined => {
  const errorUtils = runtime().ErrorUtils;
  return typeof errorUtils?.setGlobalHandler === "function" &&
    typeof errorUtils.getGlobalHandler === "function"
    ? errorUtils
    : undefined;
};

/** Hermes's rejection tracker switch, or `undefined` when the engine does not expose one. */
export const getRejectionTracker = ():
  ((options: RejectionTrackerOptions) => void) | undefined => {
  const hermes = runtime().HermesInternal;
  const enable = hermes?.enablePromiseRejectionTracker;
  return typeof enable === "function" ? enable.bind(hermes) : undefined;
};
