import { focusManager, onlineManager } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react-native";
import { AppState, Text } from "react-native";
import type { AppStateStatus } from "react-native";

import {
  NetworkBanner,
  createQueryClient,
  isTransientError,
  useIsOnline,
} from "../lib";
import { networkError, problem, timeoutError } from "./helpers";
import { emitConnectivity, listeners } from "./mocks/netinfo.mock";

describe("isTransientError", () => {
  it("is true for network and timeout errors only", () => {
    expect(isTransientError(networkError())).toBe(true);
    expect(isTransientError(timeoutError())).toBe(true);
    expect(isTransientError(problem(503))).toBe(false);
    expect(isTransientError(new Error("x"))).toBe(false);
    expect(isTransientError(undefined)).toBe(false);
  });
});

describe("createQueryClient", () => {
  it("retries a query at most twice and only after a transient error", () => {
    const retry = createQueryClient().getDefaultOptions().queries?.retry as (
      count: number,
      error: unknown
    ) => boolean;
    expect(retry(0, networkError())).toBe(true);
    expect(retry(1, timeoutError())).toBe(true);
    expect(retry(2, networkError())).toBe(false);
    expect(retry(0, problem(500))).toBe(false);
  });

  it("never retries a mutation", () => {
    expect(createQueryClient().getDefaultOptions().mutations?.retry).toBe(
      false
    );
  });

  it("merges the app's defaults over its own", () => {
    const client = createQueryClient({
      defaultOptions: {
        queries: { staleTime: 5000 },
        mutations: { gcTime: 10 },
      },
    });
    const defaults = client.getDefaultOptions();
    expect(defaults.queries?.staleTime).toBe(5000);
    expect(typeof defaults.queries?.retry).toBe("function");
    expect(defaults.mutations).toEqual({ retry: false, gcTime: 10 });
  });

  it("follows NetInfo for online state, with one subscription per app", () => {
    createQueryClient();
    createQueryClient();
    expect(listeners.size).toBe(1);
    emitConnectivity(false);
    expect(onlineManager.isOnline()).toBe(false);
    emitConnectivity(true);
    expect(onlineManager.isOnline()).toBe(true);
  });

  it("follows AppState for focus and unsubscribes when replaced", () => {
    let handler: ((status: AppStateStatus) => void) | undefined;
    const remove = jest.fn();
    jest
      .spyOn(AppState, "addEventListener")
      .mockImplementation((_type, listener) => {
        handler = listener as (status: AppStateStatus) => void;
        return { remove };
      });
    createQueryClient();
    handler?.("background");
    expect(focusManager.isFocused()).toBe(false);
    handler?.("active");
    expect(focusManager.isFocused()).toBe(true);
    createQueryClient();
    expect(remove).toHaveBeenCalled();
  });
});

describe("useIsOnline and NetworkBanner", () => {
  const Probe = () => <Text>{useIsOnline() ? "online" : "offline"}</Text>;

  it("follows connectivity and shows the banner only offline", async () => {
    await render(
      <>
        <Probe />
        <NetworkBanner />
      </>
    );

    expect(screen.getByText("online")).toBeOnTheScreen();
    expect(screen.queryByText("İnternet bağlantısı yok.")).toBeNull();
    await act(async () => emitConnectivity(false));
    expect(screen.getByText("offline")).toBeOnTheScreen();
    expect(screen.getByText("İnternet bağlantısı yok.")).toBeOnTheScreen();
    await act(async () => emitConnectivity(true));
    expect(screen.queryByText("İnternet bağlantısı yok.")).toBeNull();
  });

  it("passes the banner's props on and unsubscribes on unmount", async () => {
    emitConnectivity(false);
    const onRetry = jest.fn();
    const { unmount } = await render(
      <NetworkBanner message="Çevrimdışı" onRetry={onRetry} />
    );
    expect(screen.getByText("Çevrimdışı")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Yeniden dene" })
    ).toBeOnTheScreen();
    await unmount();
    expect(listeners.size).toBe(0);
  });
});
