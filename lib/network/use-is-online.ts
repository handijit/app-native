import { useEffect, useState } from "react";

import { subscribeToConnectivity } from "../native/netinfo";

/**
 * Whether the device is online, from NetInfo. `true` until NetInfo answers, so a cold start
 * does not flash the offline state.
 */
const useIsOnline = (): boolean => {
  const [isOnline, setIsOnline] = useState(true);
  useEffect(() => subscribeToConnectivity(setIsOnline), []);
  return isOnline;
};

export default useIsOnline;
