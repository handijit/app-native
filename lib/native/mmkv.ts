// The only file that touches react-native-mmkv. Tests replace this module, never the library.
import { createMMKV } from "react-native-mmkv";

/** The part of an MMKV instance the storage wrapper uses. */
export type KeyValueBackend = {
  getString: (key: string) => string | undefined;
  set: (key: string, value: string) => void;
  remove: (key: string) => void;
  contains: (key: string) => boolean;
  getAllKeys: () => string[];
};

// One native instance per id: MMKV maps an id to one file, and two handles on it would only
// cost memory. The map is bounded by the ids an app names in its code.
const instances = new Map<string, KeyValueBackend>();

/** The MMKV instance of an id, created on first use. */
export const openKeyValueBackend = (id: string): KeyValueBackend => {
  const existing = instances.get(id);
  if (existing !== undefined) return existing;
  const mmkv = createMMKV({ id });
  const backend: KeyValueBackend = {
    getString: (key) => mmkv.getString(key),
    set: (key, value) => mmkv.set(key, value),
    remove: (key) => {
      mmkv.remove(key);
    },
    contains: (key) => mmkv.contains(key),
    getAllKeys: () => mmkv.getAllKeys(),
  };
  instances.set(id, backend);
  return backend;
};
