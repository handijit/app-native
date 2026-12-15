// The one mock of lib/native/mmkv: an in-memory MMKV instance per id.
import type { KeyValueBackend } from "../../lib/native/mmkv";

export const files = new Map<string, Map<string, string>>();

const fileOf = (id: string): Map<string, string> => {
  const existing = files.get(id);
  if (existing) return existing;
  const created = new Map<string, string>();
  files.set(id, created);
  return created;
};

export const openKeyValueBackend = (id: string): KeyValueBackend => ({
  getString: (key) => fileOf(id).get(key),
  set: (key, value) => {
    fileOf(id).set(key, value);
  },
  remove: (key) => {
    fileOf(id).delete(key);
  },
  contains: (key) => fileOf(id).has(key),
  getAllKeys: () => [...fileOf(id).keys()],
});

export const resetMmkv = (): void => files.clear();
