// The one mock of lib/native/netinfo: a connectivity source the test drives.
type Listener = (isOnline: boolean) => void;

export const listeners = new Set<Listener>();
let current = true;

export const subscribeToConnectivity = jest.fn((listener: Listener) => {
  listeners.add(listener);
  listener(current);
  return () => {
    listeners.delete(listener);
  };
});

export const emitConnectivity = (isOnline: boolean): void => {
  current = isOnline;
  for (const listener of [...listeners]) listener(isOnline);
};

export const resetNetInfo = (): void => {
  listeners.clear();
  current = true;
};
