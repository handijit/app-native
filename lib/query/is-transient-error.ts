import { isApiError } from "@handijitcom/api-client/errors";

/**
 * Whether asking again may help: only a request that got no answer (`network`) or no complete
 * one in time (`timeout`). A problem, a contract error or an abort does not get better.
 */
const isTransientError = (error: unknown): boolean =>
  isApiError(error) && (error.kind === "network" || error.kind === "timeout");

export default isTransientError;
