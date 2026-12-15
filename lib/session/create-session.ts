import type { BearerTransport } from "@handijitcom/api-client";
import type { QueryClient } from "@tanstack/react-query";

import isRefreshRejection from "../helpers/is-refresh-rejection.helper";
import type { Logger } from "../logger/create-logger";
import { openKeyValueBackend } from "../native/mmkv";
import createSecureStore from "../storage/create-secure-store";
import type { SecureStore } from "../storage/create-secure-store";
import type {
  SessionState,
  SessionStatus,
  SessionTokens,
  SignOutReason,
} from "./session.types";

export type SessionOptions = {
  /**
   * Exchanges the stored refresh token for new tokens: the app's own request (endpoint and body
   * differ per API), usually an anonymous `client.request` with `auth: false`. Reject with the
   * client's `ApiError`: 400, 401 or 403 ends the session, anything else keeps it.
   */
  refresh: (refreshToken: string) => Promise<SessionTokens>;
  /** Tells the server to revoke the refresh token on sign-out, when the API has such an endpoint. */
  revoke?: (refreshToken: string) => Promise<void>;
  /** Cleared on every sign-out (§12): the signed-in user's cached server data. */
  queryClient?: QueryClient;
  /** Cleared on every sign-out: the user's MMKV namespace (a `Storage`, or anything with `clear`). */
  userStorage?:
    { clear: () => void } | (() => { clear: () => void } | undefined);
  /** Called after a sign-out, with why the session ended. */
  onSignOut?: (reason: SignOutReason) => void;
  /** The Keychain/Keystore service prefix of the refresh token. Default: `"app-native.session"`. */
  service?: string;
  /** Writes session events (never a token). */
  logger?: Logger;
};

export type Session = {
  /** The current state. */
  getState: () => SessionState;
  /** Calls `listener` after every change; returns the unsubscribe function. */
  subscribe: (listener: () => void) => () => void;
  /** Reads the stored refresh token at start: `signedIn` when there is one, else `signedOut`. */
  restore: () => Promise<SessionStatus>;
  /** Starts a session with the tokens a sign-in returned. */
  signIn: (tokens: SessionTokens) => Promise<void>;
  /** Ends the session: revokes (when given), clears secure storage, the user's data and the cache. */
  signOut: () => Promise<void>;
  /** The access token in memory, or `undefined`. */
  getAccessToken: () => string | undefined;
  /**
   * Renews the tokens; concurrent calls share one run. Resolves `true` when renewed, `false`
   * when there is no session or the server rejected it (the session is then over). Rejects with
   * the error of a network failure, a timeout or a 5xx, and the session stays.
   */
  refresh: () => Promise<boolean>;
  /** The api-client transport: `createApiClient({ baseUrl, transport: session.transport })`. */
  transport: BearerTransport;
};

const TOKEN_KEY = "refresh-token";
// Keychain items outlive an uninstall on iOS, MMKV files do not. A missing mark at the first
// restore means a fresh install, and a refresh token found then belongs to a previous one.
const INSTALL_MARK_STORE = "app-native";
const INSTALL_MARK_KEY = "session/installed";

const checkTokens = (method: string, tokens: unknown): SessionTokens => {
  const value = tokens as Partial<SessionTokens> | null | undefined;
  if (
    typeof value?.accessToken !== "string" ||
    value.accessToken === "" ||
    (value.refreshToken !== undefined &&
      (typeof value.refreshToken !== "string" || value.refreshToken === ""))
  ) {
    throw new TypeError(
      `session.${method}: expected { accessToken: string, refreshToken?: string } with non-empty tokens`
    );
  }
  return { accessToken: value.accessToken, refreshToken: value.refreshToken };
};

/**
 * The token carrier of a React Native app (REACT_NATIVE_APP §13): the access token in memory
 * only, the rotating refresh token in the Keychain/Keystore (memory only when the device
 * refuses), one refresh at a time, and a sign-out that clears everything the user left behind.
 */
const createSession = ({
  refresh: refreshTokens,
  revoke,
  queryClient,
  userStorage,
  onSignOut,
  service = "app-native.session",
  logger,
}: SessionOptions): Session => {
  if (typeof refreshTokens !== "function") {
    throw new TypeError(
      "createSession: refresh must be a function (refreshToken) => Promise<tokens>"
    );
  }

  const secureStore: SecureStore = createSecureStore({ service });
  const listeners = new Set<() => void>();
  let state: SessionState = { status: "signedOut", isPersistent: false };
  let accessToken: string | undefined;
  let refreshToken: string | undefined;
  // Bumped by every sign-in and sign-out: a refresh that started before one must not write
  // its tokens over the newer session (or bring back an ended one).
  let generation = 0;
  let refreshInFlight: Promise<boolean> | undefined;
  let restoreInFlight: Promise<SessionStatus> | undefined;

  const setState = (next: SessionState): void => {
    if (
      next.status === state.status &&
      next.isPersistent === state.isPersistent
    )
      return;
    state = next;
    for (const listener of [...listeners]) listener();
  };

  /** Keeps the refresh token in secure storage; memory only when the device refuses. */
  const persist = async (token: string): Promise<boolean> => {
    const isStored = await secureStore.set(TOKEN_KEY, token);
    if (!isStored) {
      logger?.warn(
        "Secure storage unavailable; the session lives in memory only"
      );
      // A previous token must not outlive the one that replaced it.
      await secureStore.remove(TOKEN_KEY);
    }
    return isStored;
  };

  const clearUserData = (): void => {
    try {
      const target =
        typeof userStorage === "function" ? userStorage() : userStorage;
      target?.clear();
    } catch (error) {
      logger?.error("Clearing the user's storage failed", { error });
    }
    queryClient?.clear();
  };

  const end = async (reason: SignOutReason): Promise<void> => {
    const ended = refreshToken;
    generation += 1;
    accessToken = undefined;
    refreshToken = undefined;
    setState({ status: "signedOut", isPersistent: false });
    if (revoke !== undefined && ended !== undefined && reason === "user") {
      // Revoking is a courtesy to the server; offline it must not keep the user waiting.
      revoke(ended).catch((error: unknown) => {
        logger?.warn("Revoking the refresh token failed", { error });
      });
    }
    if (!(await secureStore.remove(TOKEN_KEY))) {
      logger?.error("Removing the stored refresh token failed");
    }
    clearUserData();
    logger?.info("Signed out", { reason });
    onSignOut?.(reason);
  };

  const runRefresh = async (): Promise<boolean> => {
    const startedIn = generation;
    const token = refreshToken;
    if (token === undefined) return false;
    let tokens: SessionTokens;
    try {
      tokens = checkTokens("refresh", await refreshTokens(token));
    } catch (error) {
      if (startedIn !== generation) return false;
      if (isRefreshRejection(error)) {
        logger?.info("The server rejected the refresh token");
        await end("rejected");
        return false;
      }
      logger?.warn("Refresh failed; the session stays", { error });
      throw error;
    }
    if (startedIn !== generation) return false;
    accessToken = tokens.accessToken;
    if (tokens.refreshToken !== undefined && tokens.refreshToken !== token) {
      refreshToken = tokens.refreshToken;
      const isPersistent = await persist(tokens.refreshToken);
      if (startedIn !== generation) return false;
      setState({ status: "signedIn", isPersistent });
    }
    return true;
  };

  const refresh = (): Promise<boolean> => {
    refreshInFlight ??= runRefresh().finally(() => {
      refreshInFlight = undefined;
    });
    return refreshInFlight;
  };

  const runRestore = async (): Promise<SessionStatus> => {
    // A session started by signIn is newer than anything stored.
    if (state.status === "signedIn") return "signedIn";
    const startedIn = generation;
    setState({ status: "restoring", isPersistent: false });
    const installMark = openKeyValueBackend(INSTALL_MARK_STORE);
    let stored: string | undefined;
    if (installMark.contains(INSTALL_MARK_KEY)) {
      stored = await secureStore.get(TOKEN_KEY);
    } else {
      await secureStore.remove(TOKEN_KEY);
      installMark.set(INSTALL_MARK_KEY, "1");
    }
    // A sign-in while reading wins over what was stored.
    if (startedIn !== generation) return state.status;
    if (stored === undefined || stored === "") {
      setState({ status: "signedOut", isPersistent: false });
      return "signedOut";
    }
    // No network at start: the access token comes with the first request (the transport
    // refreshes when it has none), so a cold start never waits for the server.
    refreshToken = stored;
    setState({ status: "signedIn", isPersistent: true });
    return "signedIn";
  };

  const restore = (): Promise<SessionStatus> => {
    restoreInFlight ??= runRestore().finally(() => {
      restoreInFlight = undefined;
    });
    return restoreInFlight;
  };

  const signIn = async (tokens: SessionTokens): Promise<void> => {
    const { accessToken: access, refreshToken: next } = checkTokens(
      "signIn",
      tokens
    );
    if (next === undefined) {
      throw new TypeError(
        "session.signIn: a sign-in must return a refreshToken"
      );
    }
    generation += 1;
    const startedIn = generation;
    accessToken = access;
    refreshToken = next;
    setState({ status: "signedIn", isPersistent: false });
    const isPersistent = await persist(next);
    if (startedIn === generation)
      setState({ status: "signedIn", isPersistent });
  };

  const getAccessToken = (): string | undefined => accessToken;

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    restore,
    signIn,
    signOut: () => end("user"),
    getAccessToken,
    refresh,
    transport: { type: "bearer", getAccessToken, refresh },
  };
};

export default createSession;
