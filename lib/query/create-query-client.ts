import {
  QueryClient,
  focusManager,
  onlineManager,
} from "@tanstack/react-query";
import type { DefaultOptions } from "@tanstack/react-query";
import { AppState } from "react-native";

import { subscribeToConnectivity } from "../native/netinfo";
import isTransientError from "./is-transient-error";

/** How many times a query is asked again after a transient error. */
const MAX_QUERY_RETRIES = 2;

export type CreateQueryClientOptions = {
  /** Merged over the defaults per group (`queries`, `mutations`). */
  defaultOptions?: DefaultOptions;
};

/**
 * TanStack Query's managers are global: wire them once per app. Both setters replace (and clean
 * up) a previous listener, so creating a second client does not subscribe twice.
 */
const wireManagers = (): void => {
  onlineManager.setEventListener((setOnline) =>
    subscribeToConnectivity(setOnline)
  );
  focusManager.setEventListener((setFocused) => {
    const subscription = AppState.addEventListener("change", (status) => {
      setFocused(status === "active");
    });
    return () => subscription.remove();
  });
};

/**
 * A QueryClient for a React Native app (REACT_NATIVE_APP §8): online state from NetInfo, focus
 * from AppState, queries retried at most twice and only after a network failure or a timeout,
 * mutations never retried.
 */
const createQueryClient = ({
  defaultOptions = {},
}: CreateQueryClientOptions = {}): QueryClient => {
  wireManagers();
  return new QueryClient({
    defaultOptions: {
      ...defaultOptions,
      queries: {
        retry: (failureCount, error) =>
          failureCount < MAX_QUERY_RETRIES && isTransientError(error),
        ...defaultOptions.queries,
      },
      mutations: { retry: false, ...defaultOptions.mutations },
    },
  });
};

export default createQueryClient;
