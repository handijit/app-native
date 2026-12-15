// The only file that touches react-native-keychain. Tests replace this module, never the library.
import {
  ACCESSIBLE,
  STORAGE_TYPE,
  getGenericPassword,
  resetGenericPassword,
  setGenericPassword,
} from "react-native-keychain";

/** Keychain stores a username next to every secret; the wrapper keeps one secret per service. */
const ACCOUNT = "app-native";

/**
 * Writes a secret that only this device can read, and only while it is unlocked (iOS:
 * `WHEN_UNLOCKED_THIS_DEVICE_ONLY`, never synced to iCloud; Android: AES-GCM in the Keystore
 * without a biometric prompt). Resolves `false` when the platform refused to store it.
 */
export const writeSecret = async (
  service: string,
  value: string
): Promise<boolean> => {
  const result = await setGenericPassword(ACCOUNT, value, {
    service,
    accessible: ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    storage: STORAGE_TYPE.AES_GCM_NO_AUTH,
    cloudSync: false,
  });
  return result !== false;
};

/** Reads the secret of a service, or `undefined` when there is none. */
export const readSecret = async (
  service: string
): Promise<string | undefined> => {
  const credentials = await getGenericPassword({ service, cloudSync: false });
  return credentials === false ? undefined : credentials.password;
};

/** Removes the secret of a service; removing a missing one is not an error. */
export const removeSecret = async (service: string): Promise<void> => {
  await resetGenericPassword({ service, cloudSync: false });
};
