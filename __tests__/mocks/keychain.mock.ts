// The one mock of lib/native/keychain: an in-memory Keychain with switches for its failures.
export const secrets = new Map<string, string>();
export const failures = {
  write: false,
  read: false,
  remove: false,
  refuse: false,
};

export const writeSecret = jest.fn(async (service: string, value: string) => {
  if (failures.write) throw new Error("keychain write failed");
  if (failures.refuse) return false;
  secrets.set(service, value);
  return true;
});

export const readSecret = jest.fn(async (service: string) => {
  if (failures.read) throw new Error("keychain read failed");
  return secrets.get(service);
});

export const removeSecret = jest.fn(async (service: string) => {
  if (failures.remove) throw new Error("keychain remove failed");
  secrets.delete(service);
});

export const resetKeychain = (): void => {
  secrets.clear();
  Object.assign(failures, {
    write: false,
    read: false,
    remove: false,
    refuse: false,
  });
};
