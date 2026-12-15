import {
  checkNotificationPermission,
  checkPlatformPermission,
  openApplicationSettings,
  requestNotificationPermission,
  requestPlatformPermission,
} from "../native/permissions";
import type {
  NotificationOption,
  Permission,
  PermissionStatus,
  Rationale,
} from "../native/permissions";

/**
 * A permission: a platform name of react-native-permissions (`"ios.permission.CAMERA"`,
 * `"android.permission.CAMERA"`; type-checked) or `"notifications"`.
 */
export type AppPermission = Permission | "notifications";

/**
 * - `granted`: the feature can run (iOS limited photo access counts: the user chose photos).
 * - `denied`: not yet decided, or declined in a way the system may ask again.
 * - `blocked`: the system will not ask again; offer `openAppSettings`.
 * - `unavailable`: this device or platform does not have the feature.
 */
export type PermissionResult = "granted" | "denied" | "blocked" | "unavailable";

export type RequestPermissionOptions = {
  /** Android: the explanation shown before the system dialog when the user declined once. */
  rationale?: Rationale;
  /** iOS notifications: what to ask for. Default: alert, badge, sound. */
  notificationOptions?: NotificationOption[];
};

const toResult = (status: PermissionStatus): PermissionResult =>
  status === "limited" ? "granted" : status;

/** The current state of a permission, without asking the user. */
export const checkPermission = async (
  permission: AppPermission
): Promise<PermissionResult> =>
  toResult(
    permission === "notifications"
      ? await checkNotificationPermission()
      : await checkPlatformPermission(permission)
  );

/**
 * Asks for a permission at the moment its feature is used (REACT_NATIVE_APP §11). It shows the
 * system dialog only when the system still can (`denied`); a granted, blocked or unavailable
 * permission is returned as it is.
 */
export const requestPermission = async (
  permission: AppPermission,
  {
    rationale,
    notificationOptions = ["alert", "badge", "sound"],
  }: RequestPermissionOptions = {}
): Promise<PermissionResult> => {
  const current = await checkPermission(permission);
  if (current !== "denied") return current;
  return toResult(
    permission === "notifications"
      ? await requestNotificationPermission(notificationOptions, rationale)
      : await requestPlatformPermission(permission, rationale)
  );
};

/** Opens this app's page in the system settings, the way back from `blocked`. */
export const openAppSettings = (): Promise<void> => openApplicationSettings();
