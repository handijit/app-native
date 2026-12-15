// The only file that touches react-native-permissions. Tests replace this module.
import {
  check,
  checkNotifications,
  openSettings,
  request,
  requestNotifications,
} from "react-native-permissions";
import type {
  NotificationOption,
  Permission,
  PermissionStatus,
  Rationale,
} from "react-native-permissions";

export type { NotificationOption, Permission, PermissionStatus, Rationale };

export const checkPlatformPermission = (
  permission: Permission
): Promise<PermissionStatus> => check(permission);

export const requestPlatformPermission = (
  permission: Permission,
  rationale?: Rationale
): Promise<PermissionStatus> => request(permission, rationale);

export const checkNotificationPermission =
  async (): Promise<PermissionStatus> => (await checkNotifications()).status;

export const requestNotificationPermission = async (
  options: NotificationOption[],
  rationale?: Rationale
): Promise<PermissionStatus> =>
  (await requestNotifications(options, rationale)).status;

/** Opens this app's page in the system settings. */
export const openApplicationSettings = (): Promise<void> =>
  openSettings("application");
