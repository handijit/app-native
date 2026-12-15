import { readSecret, removeSecret, writeSecret } from "../native/keychain";

export type SecureStoreOptions = {
  /** The prefix of the Keychain/Keystore service names. Default: `"app-native"`. */
  service?: string;
};

/**
 * Secrets in the Keychain (iOS) or the Keystore (Android): readable on this device only, and
 * only while it is unlocked. A platform failure never falls back to plain text.
 */
export type SecureStore = {
  /** The secret, or `undefined` when there is none or the platform cannot read it now. */
  get: (key: string) => Promise<string | undefined>;
  /** Resolves `true` when stored, `false` when secure storage is unavailable. */
  set: (key: string, value: string) => Promise<boolean>;
  /** Removes the secret; resolves `false` when the platform failed to remove it. */
  remove: (key: string) => Promise<boolean>;
};

const checkKey = (method: string, key: unknown): void => {
  if (typeof key !== "string" || key === "") {
    throw new TypeError(
      `SecureStore.${method}: key must be a non-empty string, received ${typeof key}`
    );
  }
};

/** Creates a secure store; one Keychain/Keystore service per key: `<service>:<key>`. */
const createSecureStore = ({
  service = "app-native",
}: SecureStoreOptions = {}): SecureStore => {
  const serviceOf = (key: string): string => `${service}:${key}`;
  return {
    get: async (key) => {
      checkKey("get", key);
      try {
        return await readSecret(serviceOf(key));
      } catch {
        // A Keystore key invalidated by a lock-screen change, a locked device: no secret now.
        return undefined;
      }
    },
    set: async (key, value) => {
      checkKey("set", key);
      if (typeof value !== "string") {
        throw new TypeError(
          `SecureStore.set: value must be a string, received ${typeof value}`
        );
      }
      try {
        return await writeSecret(serviceOf(key), value);
      } catch {
        return false;
      }
    },
    remove: async (key) => {
      checkKey("remove", key);
      try {
        await removeSecret(serviceOf(key));
        return true;
      } catch {
        return false;
      }
    },
  };
};

export default createSecureStore;
