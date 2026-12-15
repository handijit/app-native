// The one mock of lib/native/permissions: every call answers "granted" unless a test says else.
import type { PermissionStatus } from "../../lib/native/permissions";

const granted = async (): Promise<PermissionStatus> => "granted";

export const checkPlatformPermission = jest.fn(granted);
export const requestPlatformPermission = jest.fn(granted);
export const checkNotificationPermission = jest.fn(granted);
export const requestNotificationPermission = jest.fn(granted);
export const openApplicationSettings = jest.fn(async () => undefined);

export const resetPermissions = (): void => {
  for (const mock of [
    checkPlatformPermission,
    requestPlatformPermission,
    checkNotificationPermission,
    requestNotificationPermission,
  ]) {
    mock.mockReset();
    mock.mockImplementation(granted);
  }
};
