/** Where the session is: no user, reading the stored session at start, or a user is in. */
export type SessionStatus = "signedOut" | "restoring" | "signedIn";

/** The observable state of a session. A new object on every change. */
export type SessionState = {
  status: SessionStatus;
  /**
   * Whether the refresh token is in secure storage. `false` while signed in means it lives in
   * memory only (the device refused to store it) and the user signs in again after a restart.
   */
  isPersistent: boolean;
};

/** What a sign-in or a refresh gives: a short-lived access token and the (rotated) refresh token. */
export type SessionTokens = {
  accessToken: string;
  /** The new refresh token; leave it out when the server does not rotate it. */
  refreshToken?: string;
};

/** Why a session ended. */
export type SignOutReason = "user" | "rejected";
