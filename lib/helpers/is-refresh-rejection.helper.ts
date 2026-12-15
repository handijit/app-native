import { isApiError } from "@handijitcom/api-client/errors";

const REJECTION_STATUSES = new Set([400, 401, 403]);

/**
 * Whether a failed refresh means the server refused the refresh token (400, 401, 403), which
 * ends the session. Anything else (offline, a timeout, a 5xx, a contract error) leaves it be.
 */
const isRefreshRejection = (error: unknown): boolean =>
  isApiError(error) &&
  (error.kind === "problem" || error.kind === "unexpected-response") &&
  REJECTION_STATUSES.has(error.status);

export default isRefreshRejection;
