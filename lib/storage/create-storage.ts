import { openKeyValueBackend } from "../native/mmkv";
import type { JsonValue } from "../types/json";

/** The keys of a store and the JSON value each one holds. */
export type StorageSchema = Record<string, JsonValue>;

/** The untyped view a migration works on: the namespace's values as they are on disk. */
export type RawStorage = {
  /** The parsed value, or `undefined` when the key is missing or not valid JSON. */
  get: (key: string) => unknown;
  set: (key: string, value: JsonValue) => void;
  remove: (key: string) => void;
  /** The keys of the namespace, without the prefix. */
  keys: () => string[];
};

/** Moves a namespace's data from `fromVersion` to the current version. */
export type StorageMigration = (
  fromVersion: number,
  storage: RawStorage
) => void;

export type StorageOptions = {
  /** The MMKV instance (one file). Default: `"app"`. */
  id?: string;
  /** The prefix of every key, e.g. `"prefs"` or `"user:42"`; required. No `/`. */
  namespace: string;
  /** The shape version of the namespace, a whole number from 1. Default: 1. */
  version?: number;
  /** Runs once when the stored version is below `version`; see the README. */
  migrate?: StorageMigration;
};

/** A typed key-value store over one MMKV namespace; every value is stored as JSON. */
export type Storage<S extends StorageSchema> = {
  readonly namespace: string;
  /** The value of a key, or `undefined` when it is missing or unreadable. */
  get: <K extends keyof S & string>(key: K) => S[K] | undefined;
  set: <K extends keyof S & string>(key: K, value: S[K]) => void;
  remove: (key: keyof S & string) => void;
  has: (key: keyof S & string) => boolean;
  /** The keys stored in this namespace. */
  keys: () => (keyof S & string)[];
  /** Removes every key of this namespace (and its version mark); other namespaces stay. */
  clear: () => void;
};

const SEPARATOR = "/";
// Lives in the namespace but is not one of its keys: `keys()` and `get` never return it.
const VERSION_KEY = "__version";

const parse = (text: string | undefined): unknown => {
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    // A value written by something other than this wrapper, or a torn write: unreadable.
    return undefined;
  }
};

const isWholeNumberFrom = (value: unknown, min: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min;

/**
 * Opens a typed store over one MMKV namespace and brings it to `version` first (synchronously:
 * MMKV is synchronous). Keys live as `<namespace>/<key>` in the instance `id`.
 */
const createStorage = <S extends StorageSchema>({
  id = "app",
  namespace,
  version = 1,
  migrate,
}: StorageOptions): Storage<S> => {
  if (
    typeof namespace !== "string" ||
    namespace === "" ||
    namespace.includes(SEPARATOR)
  ) {
    throw new TypeError(
      `createStorage: namespace must be a non-empty string without "/", received ${typeof namespace === "string" ? JSON.stringify(namespace) : typeof namespace}`
    );
  }
  if (!isWholeNumberFrom(version, 1)) {
    throw new RangeError(
      `createStorage: version must be a whole number from 1, received ${String(version)}`
    );
  }

  const backend = openKeyValueBackend(id);
  const prefix = `${namespace}${SEPARATOR}`;
  const fullKey = (key: string): string => `${prefix}${key}`;
  const ownKeys = (): string[] =>
    backend
      .getAllKeys()
      .filter((key) => key.startsWith(prefix))
      .map((key) => key.slice(prefix.length))
      .filter((key) => key !== VERSION_KEY);

  const raw: RawStorage = {
    get: (key) => parse(backend.getString(fullKey(key))),
    set: (key, value) => backend.set(fullKey(key), JSON.stringify(value)),
    remove: (key) => backend.remove(fullKey(key)),
    keys: ownKeys,
  };

  const storedVersion = parse(backend.getString(fullKey(VERSION_KEY)));
  const writeVersion = (): void =>
    backend.set(fullKey(VERSION_KEY), JSON.stringify(version));
  if (!isWholeNumberFrom(storedVersion, 0)) {
    // No mark: a fresh namespace starts at the current version; data without a mark predates
    // versioning and migrates from 0.
    if (ownKeys().length > 0 && migrate !== undefined) migrate(0, raw);
    writeVersion();
  } else if (storedVersion < version) {
    // The mark moves only after the migration returns, so a migration that throws runs again
    // on the next start instead of leaving half-moved data marked as done.
    migrate?.(storedVersion, raw);
    writeVersion();
  }
  // A stored version above `version` is left as it is: an older build cannot know the newer
  // shape, and erasing it would lose data the newer build still reads.

  return {
    namespace,
    get: (key) => raw.get(key) as S[typeof key] | undefined,
    set: (key, value) => raw.set(key, value),
    remove: (key) => raw.remove(key),
    has: (key) => backend.contains(fullKey(key)),
    keys: () => ownKeys(),
    clear: () => {
      for (const key of ownKeys()) backend.remove(fullKey(key));
      backend.remove(fullKey(VERSION_KEY));
    },
  };
};

export default createStorage;
