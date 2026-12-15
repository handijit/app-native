import type { ApiClient } from "@handijitcom/api-client";
import { ThemeProvider } from "@handijitcom/ui-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Linking, Pressable, Text } from "react-native";

import {
  AppLabelsProvider,
  DEFAULT_APP_LABELS,
  ErrorBoundary,
  UpdateGate,
  UpdateRequiredScreen,
  createLogger,
  useAppLabels,
  useUpdatePolicy,
} from "../lib";
import type { LogEntry } from "../lib";
import { networkError } from "./helpers";

const POLICY_PATH = "/api/public/products/demo/update-policy";

const withProviders = async (
  element: ReactElement,
  queryClient = new QueryClient({
    // Infinity: no garbage-collection timer outlives a test.
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  })
) =>
  render(
    <ThemeProvider scheme="light">
      <QueryClientProvider client={queryClient}>{element}</QueryClientProvider>
    </ThemeProvider>
  );

const collect = () => {
  const entries: LogEntry[] = [];
  const logger = createLogger({
    sink: (entry) => void entries.push(entry),
    includeDetails: true,
  });
  return { entries, logger };
};

describe("ErrorBoundary", () => {
  let shouldThrow = true;
  const Bomb = () => {
    if (shouldThrow) throw new Error("render failed for a@b.co");
    return <Text>recovered</Text>;
  };

  beforeEach(() => {
    shouldThrow = true;
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("shows a recoverable error screen, logs and reports", async () => {
    const { entries, logger } = collect();
    const onError = jest.fn();
    await withProviders(
      <ErrorBoundary logger={logger} onError={onError}>
        <Bomb />
      </ErrorBoundary>
    );
    expect(screen.getByText(DEFAULT_APP_LABELS.errorTitle)).toBeOnTheScreen();
    expect(
      screen.getByText(DEFAULT_APP_LABELS.errorDescription)
    ).toBeOnTheScreen();
    expect(entries[0]?.message).toBe(
      "Render error caught by the error boundary"
    );
    expect(JSON.stringify(entries)).not.toContain("a@b.co");
    expect(onError).toHaveBeenCalledWith(expect.any(Error), expect.any(String));

    shouldThrow = false;
    await fireEvent.press(screen.getByRole("button", { name: "Yeniden dene" }));
    expect(screen.getByText("recovered")).toBeOnTheScreen();
  });

  it("takes the app's labels and survives a throwing reporter", async () => {
    await withProviders(
      <AppLabelsProvider labels={{ errorTitle: "Beklenmeyen hata" }}>
        <ErrorBoundary
          onError={() => {
            throw new Error("reporter");
          }}
        >
          <Bomb />
        </ErrorBoundary>
      </AppLabelsProvider>
    );
    expect(screen.getByText("Beklenmeyen hata")).toBeOnTheScreen();
    expect(
      screen.getByText(DEFAULT_APP_LABELS.errorDescription)
    ).toBeOnTheScreen();
  });

  it("renders a custom fallback", async () => {
    await withProviders(
      <ErrorBoundary
        fallback={({ error, reset }) => (
          <Pressable role="button" aria-label="again" onPress={reset}>
            <Text>{(error as Error).message}</Text>
          </Pressable>
        )}
      >
        <Bomb />
      </ErrorBoundary>
    );
    expect(screen.getByText("render failed for a@b.co")).toBeOnTheScreen();
  });

  it("renders its children when nothing fails", async () => {
    shouldThrow = false;
    await withProviders(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>
    );
    expect(screen.getByText("recovered")).toBeOnTheScreen();
  });
});

describe("useAppLabels", () => {
  it("is the Turkish default outside a provider", async () => {
    const Probe = () => <Text>{useAppLabels().updateAction}</Text>;
    await render(<Probe />);
    expect(screen.getByText("Güncelle")).toBeOnTheScreen();
  });
});

describe("UpdateRequiredScreen", () => {
  it("opens the store, and says so when it cannot", async () => {
    const open = jest
      .spyOn(Linking, "openURL")
      .mockResolvedValueOnce(undefined);
    const { entries, logger } = collect();
    await withProviders(
      <UpdateRequiredScreen
        storeUrl="https://apps.apple.com/app/id1"
        logger={logger}
      />
    );
    expect(screen.getByText("Güncelleme gerekli")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Güncelle" }));
    expect(open).toHaveBeenCalledWith("https://apps.apple.com/app/id1");
    expect(
      screen.getByText(DEFAULT_APP_LABELS.updateDescription)
    ).toBeOnTheScreen();

    open.mockRejectedValueOnce(new Error("no store"));
    await fireEvent.press(screen.getByRole("button", { name: "Güncelle" }));
    expect(
      await screen.findByText(DEFAULT_APP_LABELS.updateStoreFailed)
    ).toBeOnTheScreen();
    expect(entries.map((e) => e.message)).toContain(
      "Opening the store page failed"
    );

    open.mockResolvedValueOnce(undefined);
    await fireEvent.press(screen.getByRole("button", { name: "Güncelle" }));
    expect(
      await screen.findByText(DEFAULT_APP_LABELS.updateDescription)
    ).toBeOnTheScreen();
  });
});

describe("UpdateGate and useUpdatePolicy", () => {
  const clientAnswering = (answer: () => Promise<unknown>) => {
    const request = jest.fn(answer);
    return { client: { request } as unknown as ApiClient, request };
  };

  const gate = (client: ApiClient, currentVersion = "1.2.0") => (
    <UpdateGate
      client={client}
      path={POLICY_PATH}
      currentVersion={currentVersion}
      query={{ os: "ios" }}
      storeUrl="https://apps.apple.com/app/id1"
    >
      <Text>app</Text>
    </UpdateGate>
  );

  it("blocks a version below the minimum", async () => {
    const { client, request } = clientAnswering(async () => ({
      latestVersion: "2.0.0",
      minSupportedVersion: "1.5.0",
    }));
    await withProviders(gate(client));
    expect(await screen.findByText("Güncelleme gerekli")).toBeOnTheScreen();
    expect(screen.queryByText("app")).toBeNull();
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "GET",
        path: POLICY_PATH,
        query: { os: "ios" },
        auth: false,
      }),
      expect.objectContaining({ signal: expect.anything() })
    );
  });

  it("runs while checking, when the policy cannot be read, and when up to date", async () => {
    const statuses: string[] = [];
    const Probe = ({ client }: { client: ApiClient }) => {
      statuses.push(
        useUpdatePolicy({ client, path: POLICY_PATH, currentVersion: "1.2.0" })
      );
      return null;
    };
    const failing = clientAnswering(async () => Promise.reject(networkError()));
    await withProviders(
      <>
        {gate(failing.client)}
        <Probe client={failing.client} />
      </>
    );
    expect(screen.getByText("app")).toBeOnTheScreen();
    await waitFor(() => expect(statuses).toContain("unknown"));
    expect(statuses[0]).toBe("checking");
    expect(screen.getByText("app")).toBeOnTheScreen();

    const current = clientAnswering(async () => ({ latestVersion: "1.2.0" }));
    await withProviders(gate(current.client));
    expect(await screen.findByText("app")).toBeOnTheScreen();
  });

  it("reports an available update without blocking", async () => {
    const { client } = clientAnswering(async () => ({
      latestVersion: "1.3.0",
    }));
    const Probe = () => (
      <Text>
        {useUpdatePolicy({
          client,
          path: POLICY_PATH,
          currentVersion: "1.2.0",
        })}
      </Text>
    );
    await withProviders(<Probe />);
    expect(await screen.findByText("update-available")).toBeOnTheScreen();
  });

  it("refuses a current version that is not semantic", async () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    const { client } = clientAnswering(async () => ({
      latestVersion: "1.0.0",
    }));
    await withProviders(
      <ErrorBoundary
        fallback={({ error: caught }) => (
          <Text>{(caught as Error).message}</Text>
        )}
      >
        {gate(client, "v1")}
      </ErrorBoundary>
    );
    expect(
      screen.getByText(/currentVersion must be a semantic version/)
    ).toBeOnTheScreen();
    await withProviders(
      <ErrorBoundary
        fallback={({ error: caught }) => (
          <Text>{(caught as Error).message}</Text>
        )}
      >
        {gate(client, 7 as never)}
      </ErrorBoundary>
    );
    expect(screen.getByText(/received number/)).toBeOnTheScreen();
  });
});
