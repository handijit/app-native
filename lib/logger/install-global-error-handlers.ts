import {
  getErrorUtils,
  getRejectionTracker,
  isDevelopment,
} from "../native/js-runtime";
import type { Logger } from "./create-logger";

/** Where an uncaught error came from. */
export type UncaughtErrorSource = "global" | "promise";

export type GlobalErrorHandlersOptions = {
  /** Writes every uncaught error and unhandled rejection at `error` level. */
  logger: Logger;
  /** Also called for every one of them, e.g. to send it to a crash reporter. Must not throw. */
  onError?: (
    error: unknown,
    context: { isFatal: boolean; source: UncaughtErrorSource }
  ) => void;
  /**
   * Whether to track unhandled promise rejections through Hermes. Default: in production builds
   * only; a development build keeps React Native's own tracker, which shows them in LogBox.
   */
  trackRejections?: boolean;
};

export type GlobalErrorHandlers = {
  /** Whether `ErrorUtils.setGlobalHandler` was found and set. */
  isHandlingErrors: boolean;
  /** Whether Hermes exposed a rejection tracker and it was enabled. */
  isTrackingRejections: boolean;
  /**
   * Puts the previous global handler back (if ours is still the one set) and turns the
   * rejection callbacks into no-ops; Hermes offers no way to switch its tracker off.
   */
  uninstall: () => void;
};

/**
 * Logs every uncaught JavaScript error (`ErrorUtils.setGlobalHandler`, chained to the handler
 * that was set before, so React Native still shows or reports it) and, where Hermes exposes
 * `HermesInternal.enablePromiseRejectionTracker`, every unhandled promise rejection.
 */
const installGlobalErrorHandlers = ({
  logger,
  onError,
  trackRejections = !isDevelopment(),
}: GlobalErrorHandlersOptions): GlobalErrorHandlers => {
  let isActive = true;
  const report = (
    error: unknown,
    isFatal: boolean,
    source: UncaughtErrorSource
  ): void => {
    if (!isActive) return;
    logger.error(
      source === "promise"
        ? "Unhandled promise rejection"
        : isFatal
          ? "Fatal JavaScript error"
          : "Uncaught JavaScript error",
      { error }
    );
    try {
      onError?.(error, { isFatal, source });
    } catch {
      // A failing reporter must not replace the original error.
    }
  };

  const errorUtils = getErrorUtils();
  const previous = errorUtils?.getGlobalHandler();
  const handler = (error: unknown, isFatal?: boolean): void => {
    report(error, isFatal === true, "global");
    previous?.(error, isFatal);
  };
  errorUtils?.setGlobalHandler(handler);

  const enableTracker = trackRejections ? getRejectionTracker() : undefined;
  enableTracker?.({
    allRejections: true,
    onUnhandled: (_id, rejection) => report(rejection, false, "promise"),
    onHandled: (id) => {
      if (isActive) logger.info("Promise rejection handled late", { id });
    },
  });

  return {
    isHandlingErrors: errorUtils !== undefined,
    isTrackingRejections: enableTracker !== undefined,
    uninstall: () => {
      isActive = false;
      if (
        errorUtils !== undefined &&
        previous !== undefined &&
        errorUtils.getGlobalHandler() === handler
      ) {
        errorUtils.setGlobalHandler(previous);
      }
    },
  };
};

export default installGlobalErrorHandlers;
