// The only file that touches @react-native-community/netinfo. Tests replace this module.
import NetInfo from "@react-native-community/netinfo";
import type { NetInfoState } from "@react-native-community/netinfo";

// `isConnected` is `null` until the platform knows; an unknown state counts as online, so a
// cold start never pauses queries or flashes the offline banner before the first answer.
const isOnline = (state: NetInfoState): boolean => state.isConnected !== false;

/**
 * Calls `listener` with whether the device is online, at once with the current state and on
 * every change. Returns the unsubscribe function.
 */
export const subscribeToConnectivity = (
  listener: (isOnline: boolean) => void
): (() => void) =>
  NetInfo.addEventListener((state) => {
    listener(isOnline(state));
  });
