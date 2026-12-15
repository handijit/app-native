import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

import {
  checkPermission,
  openAppSettings,
  requestPermission,
} from "./request-permission";
import type {
  AppPermission,
  PermissionResult,
  RequestPermissionOptions,
} from "./request-permission";

export type UsePermissionResult = {
  /** `undefined` until the first check answers. */
  status: PermissionResult | undefined;
  /** Asks (when the system still can) and resolves the new status. */
  request: () => Promise<PermissionResult>;
  /** Opens the app's settings page. */
  openSettings: () => Promise<void>;
};

/**
 * A permission's status for a screen: checked on mount (never asking) and again whenever the
 * app comes back to the foreground, e.g. from the settings page.
 */
const usePermission = (
  permission: AppPermission,
  options?: RequestPermissionOptions
): UsePermissionResult => {
  const [status, setStatus] = useState<PermissionResult | undefined>(undefined);

  useEffect(() => {
    let isMounted = true;
    const refresh = (): void => {
      checkPermission(permission).then(
        (next) => {
          if (isMounted) setStatus(next);
        },
        () => {
          // A failing check leaves the last known status; `request` reports errors.
        }
      );
    };
    refresh();
    const subscription = AppState.addEventListener("change", (appState) => {
      if (appState === "active") refresh();
    });
    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, [permission]);

  const request = useCallback(async (): Promise<PermissionResult> => {
    const next = await requestPermission(permission, options);
    setStatus(next);
    return next;
  }, [permission, options]);

  return { status, request, openSettings: openAppSettings };
};

export default usePermission;
