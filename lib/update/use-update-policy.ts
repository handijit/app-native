import { getUpdatePolicy } from "@handijitcom/api-client";
import type { ApiClient, ApiRequest } from "@handijitcom/api-client";
import {
  evaluateUpdatePolicy,
  isVersion,
} from "@handijitcom/api-client/version";
import { useQuery } from "@tanstack/react-query";

/**
 * - `checking`: the policy has not arrived yet; the app runs.
 * - `unknown`: the policy could not be read; the app runs (REACT_NATIVE_APP §18).
 * - `up-to-date`, `update-available`: the app runs.
 * - `update-required`: this version is below the minimum supported one.
 */
export type UpdatePolicyStatus =
  | "checking"
  | "unknown"
  | "up-to-date"
  | "update-available"
  | "update-required";

export type UseUpdatePolicyOptions = {
  /** The client of the API that serves the policy (the request is anonymous). */
  client: ApiClient;
  /** The policy path, e.g. `/api/public/products/my-app/update-policy`. */
  path: string;
  /** This build's version, `MAJOR.MINOR.PATCH` (e.g. from the native app info). */
  currentVersion: string;
  /** The query, e.g. `{ os: Platform.OS }`. */
  query?: ApiRequest["query"];
  /** How long a policy is fresh, in ms; it is read again on the next foreground after. Default: 15 min. */
  staleTime?: number;
};

const DEFAULT_STALE_TIME = 15 * 60_000;

/** Reads the update policy through TanStack Query and decides for this build. */
const useUpdatePolicy = ({
  client,
  path,
  currentVersion,
  query,
  staleTime = DEFAULT_STALE_TIME,
}: UseUpdatePolicyOptions): UpdatePolicyStatus => {
  if (!isVersion(currentVersion)) {
    throw new TypeError(
      `useUpdatePolicy: currentVersion must be a semantic version like "1.4.0", received ${typeof currentVersion === "string" ? JSON.stringify(currentVersion) : typeof currentVersion}`
    );
  }
  const policy = useQuery({
    queryKey: ["@handijitcom/app-native", "update-policy", path, query ?? null],
    queryFn: ({ signal }) => getUpdatePolicy(client, path, { query, signal }),
    staleTime,
  });
  if (policy.data !== undefined)
    return evaluateUpdatePolicy(currentVersion, policy.data);
  return policy.isError ? "unknown" : "checking";
};

export default useUpdatePolicy;
