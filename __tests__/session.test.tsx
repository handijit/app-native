import { QueryClient } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";

import { createLogger, createSession, createStorage, useSession } from "../lib";
import type { LogEntry, Session, SessionOptions, SessionTokens } from "../lib";
import {
  deferred,
  networkError,
  problem,
  timeoutError,
  unexpected,
} from "./helpers";
import {
  failures,
  removeSecret,
  secrets,
  writeSecret,
} from "./mocks/keychain.mock";
import { files } from "./mocks/mmkv.mock";

const SERVICE = "app-native.session:refresh-token";
const INSTALLED = () =>
  files.set("app-native", new Map([["session/installed", "1"]]));

const setup = (options: Partial<SessionOptions> = {}) => {
  const entries: LogEntry[] = [];
  const refresh = jest.fn<Promise<SessionTokens>, [string]>(async () => ({
    accessToken: "access-2",
    refreshToken: "refresh-2",
  }));
  const session = createSession({
    refresh,
    logger: createLogger({
      sink: (entry) => entries.push(entry),
      includeDetails: true,
    }),
    ...options,
  });
  return { session, refresh, entries };
};

const signedIn = async (session: Session) =>
  session.signIn({ accessToken: "access-1", refreshToken: "refresh-1" });

describe("createSession", () => {
  it("refuses a missing refresh function", () => {
    expect(() => createSession({} as never)).toThrow(TypeError);
  });

  describe("restore", () => {
    it("clears a token left by a previous install and marks this one", async () => {
      secrets.set(SERVICE, "stale");
      const { session } = setup();
      expect(await session.restore()).toBe("signedOut");
      expect(secrets.has(SERVICE)).toBe(false);
      expect(files.get("app-native")?.get("session/installed")).toBe("1");
    });

    it("signs in from the stored token without a request", async () => {
      INSTALLED();
      secrets.set(SERVICE, "refresh-1");
      const { session, refresh } = setup();
      const states: string[] = [];
      session.subscribe(() => states.push(session.getState().status));
      expect(await session.restore()).toBe("signedIn");
      expect(states).toEqual(["restoring", "signedIn"]);
      expect(session.getState()).toEqual({
        status: "signedIn",
        isPersistent: true,
      });
      expect(session.getAccessToken()).toBeUndefined();
      expect(refresh).not.toHaveBeenCalled();
    });

    it("is signed out without a stored token, or when it cannot be read", async () => {
      INSTALLED();
      const { session } = setup();
      expect(await session.restore()).toBe("signedOut");
      secrets.set(SERVICE, "refresh-1");
      failures.read = true;
      expect(await session.restore()).toBe("signedOut");
    });

    it("shares one run between concurrent calls", async () => {
      INSTALLED();
      secrets.set(SERVICE, "refresh-1");
      const { session } = setup();
      const [first, second] = await Promise.all([
        session.restore(),
        session.restore(),
      ]);
      expect([first, second]).toEqual(["signedIn", "signedIn"]);
    });

    it("keeps a session that a sign-in started", async () => {
      const { session } = setup();
      await signedIn(session);
      expect(await session.restore()).toBe("signedIn");
      expect(session.getAccessToken()).toBe("access-1");
    });

    it("lets a sign-in during the read win", async () => {
      INSTALLED();
      secrets.set(SERVICE, "old");
      const { session } = setup();
      const restoring = session.restore();
      await signedIn(session);
      expect(await restoring).toBe("signedIn");
      expect(secrets.get(SERVICE)).toBe("refresh-1");
    });
  });

  describe("signIn", () => {
    it("keeps the access token in memory and the refresh token in secure storage", async () => {
      const { session } = setup();
      await signedIn(session);
      expect(session.getAccessToken()).toBe("access-1");
      expect(secrets.get(SERVICE)).toBe("refresh-1");
      expect(session.getState()).toEqual({
        status: "signedIn",
        isPersistent: true,
      });
    });

    it("lives in memory only when secure storage refuses, never in plain text", async () => {
      secrets.set(SERVICE, "older");
      failures.refuse = true;
      const { session, entries } = setup();
      await signedIn(session);
      expect(session.getState()).toEqual({
        status: "signedIn",
        isPersistent: false,
      });
      expect(secrets.has(SERVICE)).toBe(false);
      expect(files.get("app")).toBeUndefined();
      expect(entries.map((e) => e.message)).toContain(
        "Secure storage unavailable; the session lives in memory only"
      );
    });

    it("refuses malformed tokens", async () => {
      const { session } = setup();
      await expect(session.signIn({ accessToken: "" })).rejects.toThrow(
        TypeError
      );
      await expect(session.signIn({ accessToken: "a" })).rejects.toThrow(
        "must return a refreshToken"
      );
      await expect(
        session.signIn({ accessToken: "a", refreshToken: "" })
      ).rejects.toThrow(TypeError);
      await expect(session.signIn(null as never)).rejects.toThrow(TypeError);
    });

    it("ignores the storage result of a sign-in that a newer one replaced", async () => {
      const { session } = setup();
      const first = session.signIn({ accessToken: "a1", refreshToken: "r1" });
      const second = session.signIn({ accessToken: "a2", refreshToken: "r2" });
      await Promise.all([first, second]);
      expect(session.getAccessToken()).toBe("a2");
      expect(secrets.get(SERVICE)).toBe("r2");
    });
  });

  describe("refresh", () => {
    it("is false without a session", async () => {
      const { session, refresh } = setup();
      expect(await session.refresh()).toBe(false);
      expect(refresh).not.toHaveBeenCalled();
    });

    it("rotates the refresh token", async () => {
      const { session, refresh } = setup();
      await signedIn(session);
      expect(await session.refresh()).toBe(true);
      expect(refresh).toHaveBeenCalledWith("refresh-1");
      expect(session.getAccessToken()).toBe("access-2");
      expect(secrets.get(SERVICE)).toBe("refresh-2");
    });

    it("keeps the refresh token when the server does not rotate it", async () => {
      const { session } = setup({
        refresh: async () => ({ accessToken: "access-2" }),
      });
      await signedIn(session);
      expect(await session.refresh()).toBe(true);
      expect(secrets.get(SERVICE)).toBe("refresh-1");
    });

    it("single-flights concurrent calls", async () => {
      const gate = deferred<SessionTokens>();
      const refresh = jest.fn(() => gate.promise);
      const { session } = setup({ refresh });
      await signedIn(session);
      const calls = [
        session.refresh(),
        session.refresh(),
        (session.transport.refresh as () => Promise<boolean>)(),
      ];
      gate.resolve({ accessToken: "a", refreshToken: "r" });
      expect(await Promise.all(calls)).toEqual([true, true, true]);
      expect(refresh).toHaveBeenCalledTimes(1);
      // A later refresh is a new run.
      await session.refresh();
      expect(refresh).toHaveBeenCalledTimes(2);
    });

    it.each([
      ["a 400", problem(400)],
      ["a 401 problem", problem(401)],
      ["a 401 without a body", unexpected(401)],
      ["a 403", problem(403)],
    ])("ends the session on %s and clears everything", async (_, error) => {
      const queryClient = new QueryClient();
      const clear = jest.spyOn(queryClient, "clear");
      const user = createStorage<{ name: string }>({ namespace: "user" });
      user.set("name", "Ayşe");
      const onSignOut = jest.fn();
      const revoke = jest.fn(async () => undefined);
      const { session } = setup({
        refresh: async () => Promise.reject(error),
        queryClient,
        userStorage: user,
        onSignOut,
        revoke,
      });
      await signedIn(session);
      expect(await session.refresh()).toBe(false);
      expect(session.getState()).toEqual({
        status: "signedOut",
        isPersistent: false,
      });
      expect(session.getAccessToken()).toBeUndefined();
      expect(secrets.has(SERVICE)).toBe(false);
      expect(user.keys()).toEqual([]);
      expect(clear).toHaveBeenCalled();
      expect(onSignOut).toHaveBeenCalledWith("rejected");
      // The server already refused the token: nothing to revoke.
      expect(revoke).not.toHaveBeenCalled();
    });

    it.each([
      ["offline", networkError()],
      ["a timeout", timeoutError()],
      ["a 500", problem(500)],
      ["a 503 without a body", unexpected(503)],
      ["a 404", problem(404)],
      ["a programmer error", new TypeError("bug")],
    ])("keeps the session on %s and passes the error on", async (_, error) => {
      const { session } = setup({ refresh: async () => Promise.reject(error) });
      await signedIn(session);
      await expect(session.refresh()).rejects.toBe(error);
      expect(session.getState().status).toBe("signedIn");
      expect(secrets.get(SERVICE)).toBe("refresh-1");
    });

    it("keeps the session when the refresh answers malformed tokens", async () => {
      const { session } = setup({ refresh: async () => ({ accessToken: "" }) });
      await signedIn(session);
      await expect(session.refresh()).rejects.toThrow(TypeError);
      expect(session.getState().status).toBe("signedIn");
    });

    it("drops the result of a refresh that a sign-out overtook", async () => {
      const gate = deferred<SessionTokens>();
      const { session } = setup({ refresh: () => gate.promise });
      await signedIn(session);
      const running = session.refresh();
      await session.signOut();
      gate.resolve({ accessToken: "late", refreshToken: "late" });
      expect(await running).toBe(false);
      expect(session.getAccessToken()).toBeUndefined();
      expect(secrets.has(SERVICE)).toBe(false);
    });

    it("drops the rejection of a refresh that a sign-out overtook", async () => {
      const gate = deferred<SessionTokens>();
      const onSignOut = jest.fn();
      const { session } = setup({ refresh: () => gate.promise, onSignOut });
      await signedIn(session);
      const running = session.refresh();
      await session.signOut();
      gate.reject(problem(401));
      expect(await running).toBe(false);
      expect(onSignOut).toHaveBeenCalledTimes(1);
    });

    it("drops a rotation that a sign-out overtook while it was being stored", async () => {
      const { session } = setup();
      await signedIn(session);
      const write = deferred<boolean>();
      writeSecret.mockImplementationOnce(() => write.promise);
      const running = session.refresh();
      await waitFor(() =>
        expect(writeSecret).toHaveBeenCalledWith(SERVICE, "refresh-2")
      );
      await session.signOut();
      write.resolve(true);
      expect(await running).toBe(false);
      expect(session.getState().status).toBe("signedOut");
    });

    it("moves to memory only when the rotated token cannot be stored", async () => {
      const { session } = setup();
      await signedIn(session);
      failures.refuse = true;
      expect(await session.refresh()).toBe(true);
      expect(session.getState()).toEqual({
        status: "signedIn",
        isPersistent: false,
      });
      expect(secrets.has(SERVICE)).toBe(false);
    });
  });

  describe("signOut", () => {
    it("revokes in the background and clears local state at once", async () => {
      const gate = deferred<void>();
      const revoke = jest.fn(() => gate.promise);
      const user = { clear: jest.fn() };
      const { session } = setup({ revoke, userStorage: () => user });
      await signedIn(session);
      await session.signOut();
      expect(revoke).toHaveBeenCalledWith("refresh-1");
      expect(user.clear).toHaveBeenCalled();
      expect(session.getState().status).toBe("signedOut");
      gate.resolve();
    });

    it("logs a failed revoke, a failed removal and a failing user storage", async () => {
      const { session, entries } = setup({
        revoke: async () => Promise.reject(networkError()),
        userStorage: () => ({
          clear: () => {
            throw new Error("disk");
          },
        }),
      });
      await signedIn(session);
      failures.remove = true;
      await session.signOut();
      await Promise.resolve();
      const messages = entries.map((e) => e.message);
      expect(messages).toContain("Removing the stored refresh token failed");
      expect(messages).toContain("Clearing the user's storage failed");
      expect(messages).toContain("Revoking the refresh token failed");
      expect(messages).toContain("Signed out");
    });

    it("works without a session, a revoke or a user storage", async () => {
      const { session } = setup({ userStorage: () => undefined });
      await session.signOut();
      expect(removeSecret).toHaveBeenCalledWith(SERVICE);
      expect(session.getState().status).toBe("signedOut");
    });

    it("never writes a token to the log", async () => {
      const { session, entries } = setup({
        refresh: async () => Promise.reject(problem(401)),
      });
      await signedIn(session);
      await session.refresh();
      expect(JSON.stringify(entries)).not.toMatch(/refresh-1|access-1/);
    });
  });

  it("gives api-client a bearer transport", async () => {
    const { session } = setup();
    await signedIn(session);
    expect(session.transport.type).toBe("bearer");
    expect(await session.transport.getAccessToken()).toBe("access-1");
  });

  it("stops notifying an unsubscribed listener", async () => {
    const { session } = setup();
    const listener = jest.fn();
    const unsubscribe = session.subscribe(listener);
    unsubscribe();
    await signedIn(session);
    expect(listener).not.toHaveBeenCalled();
  });
});

describe("useSession", () => {
  it("re-renders on every change", async () => {
    const { session } = setup();
    const Probe = () => <Text>{useSession(session).status}</Text>;
    await render(<Probe />);
    expect(screen.getByText("signedOut")).toBeOnTheScreen();
    await act(async () => {
      await signedIn(session);
    });
    expect(screen.getByText("signedIn")).toBeOnTheScreen();
  });
});
