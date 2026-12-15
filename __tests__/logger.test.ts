import {
  consoleSink,
  createLogger,
  installGlobalErrorHandlers,
  redact,
  redactValue,
} from "../lib";
import type { LogEntry } from "../lib";
import { problem } from "./helpers";

const JWT =
  "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U";

describe("redact", () => {
  it.each([
    [`token ${JWT} end`, "token [jwt] end"],
    ["Authorization: Bearer abc.def-ghi", "Authorization: Bearer [redacted]"],
    ["basic QWxhZGRpbjpvcGVu", "basic [redacted]"],
    ["/cb?code_verifier=xyz&state=1", "/cb?code_verifier=[redacted]&state=1"],
    ['{"refreshToken":"r-1","id":7}', '{"refreshToken":"[redacted]","id":7}'],
    ["password = hunter2", "password = [redacted]"],
    ["api_key: k1", "api_key: [redacted]"],
    ["mail ayse.yilmaz+test@example.com.tr now", "mail [email] now"],
    ["IBAN TR33 0006 1005 1978 6457 8413 26 sent", "IBAN [iban] sent"],
    ["TR330006100519786457841326", "[iban]"],
    ["call +90 532 123 45 67", "call [phone]"],
    ["call +44 20 7946 0958", "call [phone]"],
    ["call 0532 123 45 67", "call [phone]"],
    ["call 05321234567.", "call [phone]."],
    ["(212) 555 12 34", "[phone]"],
    ["5321234567", "[phone]"],
  ])("masks %s", (input, expected) => {
    expect(redact(input)).toBe(expected);
  });

  it.each([
    "GET /orders/42 answered 200 in 35 ms",
    "order 2026-12-15 at 13:45",
    "user 18 updated",
    "timestamp 1734260000000",
    "v1.4.0 build 12345",
  ])("leaves %s alone", (input) => {
    expect(redact(input)).toBe(input);
  });

  it("stays linear on hostile input", () => {
    const hostile = `${"a.".repeat(20_000)}@${"b-".repeat(20_000)}`;
    const started = Date.now();
    redact(hostile);
    redact("+1".repeat(50_000));
    redact("0".repeat(100_000));
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe("redactValue", () => {
  it("masks sensitive keys and strings, deeply", () => {
    expect(
      redactValue({
        accessToken: "a",
        nested: {
          email: "x@y.co",
          note: "mail x@y.co",
          list: ["+90 532 123 45 67", 1, true, null],
        },
        iban: "TR..",
        phoneNumber: 5,
        count: 3,
        missing: undefined,
        big: 10n,
        fn: () => 1,
        sym: Symbol("s"),
      })
    ).toEqual({
      accessToken: "[redacted]",
      nested: {
        email: "[redacted]",
        note: "mail [email]",
        list: ["[phone]", 1, true, null],
      },
      iban: "[redacted]",
      phoneNumber: "[redacted]",
      count: 3,
      missing: undefined,
      big: "10n",
      fn: "[function]",
      sym: "Symbol(s)",
    });
  });

  it("keeps an error's name, message, stack, cause and fields", () => {
    const error = new Error(`failed for a@b.co`, { cause: problem(401) });
    const value = redactValue(error) as Record<string, unknown>;
    expect(value.name).toBe("Error");
    expect(value.message).toBe("failed for [email]");
    expect(typeof value.stack).toBe("string");
    expect((value.cause as Record<string, unknown>).status).toBe(401);
    expect((value.cause as Record<string, unknown>).kind).toBe("problem");
    const bare = new Error("x");
    bare.stack = undefined;
    expect(redactValue(bare)).toEqual({ name: "Error", message: "x" });
  });

  it("bounds cycles, depth, width and throwing getters", () => {
    const cycle: Record<string, unknown> = { a: 1 };
    cycle.self = cycle;
    expect(redactValue(cycle)).toEqual({ a: 1, self: "[circular]" });

    const shared = { v: 1 };
    expect(redactValue({ x: shared, y: shared })).toEqual({
      x: { v: 1 },
      y: { v: 1 },
    });

    let deep: unknown = "end";
    for (let i = 0; i < 10; i += 1) deep = { d: deep };
    expect(JSON.stringify(redactValue(deep))).toContain("[depth]");

    const long = Array.from({ length: 60 }, (_, i) => i);
    const items = redactValue(long) as unknown[];
    expect(items).toHaveLength(51);
    expect(items[50]).toBe("[10 more]");

    const wide = Object.fromEntries(
      Array.from({ length: 55 }, (_, i) => [`k${i}`, i])
    );
    expect((redactValue(wide) as Record<string, unknown>)["[more]"]).toBe(
      "5 keys"
    );

    const hostile = Object.defineProperty({}, "boom", {
      enumerable: true,
      get: () => {
        throw new Error("getter");
      },
    });
    expect(redactValue(hostile)).toEqual({ boom: "[unreadable]" });
  });
});

describe("createLogger", () => {
  const collect = () => {
    const entries: LogEntry[] = [];
    return { entries, sink: (entry: LogEntry) => void entries.push(entry) };
  };

  it("writes redacted entries at or above its level", () => {
    const { entries, sink } = collect();
    const logger = createLogger({ sink, level: "info", scope: "auth" });
    logger.debug("hidden");
    logger.info("Signed in as a@b.co", { token: "t", user: { id: 1 } });
    logger.warn("w");
    logger.error("e");
    expect(entries.map((e) => e.level)).toEqual(["info", "warn", "error"]);
    expect(entries[0]).toEqual({
      level: "info",
      message: "Signed in as [email]",
      scope: "auth",
      details: { token: "[redacted]", user: { id: 1 } },
      time: expect.any(Number),
    });
  });

  it("drops details unless asked, and has a scope only when given", () => {
    const { entries, sink } = collect();
    createLogger({ sink, includeDetails: false }).info("m", { a: 1 });
    createLogger({ sink }).info("n");
    expect(entries[0]).toEqual({
      level: "info",
      message: "m",
      time: expect.any(Number),
    });
    expect(entries[1]).not.toHaveProperty("details");
  });

  it("chains scopes in children", () => {
    const { entries, sink } = collect();
    const root = createLogger({ sink, level: "debug" });
    root.child("api").child("orders").debug("x");
    createLogger({ sink, scope: "app" }).child("ui").info("y");
    expect(entries.map((e) => e.scope)).toEqual(["api:orders", "app:ui"]);
  });

  it("survives a throwing sink", () => {
    const logger = createLogger({
      sink: () => {
        throw new Error("disk full");
      },
    });
    expect(() => logger.error("x")).not.toThrow();
  });

  describe("in a production build", () => {
    const dev = (globalThis as { __DEV__?: boolean }).__DEV__;
    beforeEach(() => {
      (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    });
    afterEach(() => {
      (globalThis as { __DEV__?: boolean }).__DEV__ = dev;
    });

    it("writes warn and above, without details, and nowhere by default", () => {
      const { entries, sink } = collect();
      const logger = createLogger({ sink });
      logger.info("i");
      logger.warn("w", { secret: 1 });
      expect(entries).toEqual([
        { level: "warn", message: "w", time: expect.any(Number) },
      ]);
      expect(entries[0]).not.toHaveProperty("details");
      const spy = jest
        .spyOn(console, "error")
        .mockImplementation(() => undefined);
      createLogger().error("quiet");
      createLogger().child("c").error("quiet");
      expect(spy).not.toHaveBeenCalled();
    });
  });

  it("uses the console sink in development", () => {
    const spy = jest
      .spyOn(console, "debug")
      .mockImplementation(() => undefined);
    createLogger().debug("dev line", { a: 1 });
    expect(spy).toHaveBeenCalledWith("dev line", { a: 1 });
  });
});

describe("consoleSink", () => {
  it.each(["debug", "info", "warn", "error"] as const)(
    "writes %s to its console method",
    (level) => {
      const spy = jest
        .spyOn(console, level)
        .mockImplementation(() => undefined);
      consoleSink({ level, message: "m", time: 0 });
      consoleSink({
        level,
        message: "m",
        scope: "s",
        details: { a: 1 },
        time: 0,
      });
      expect(spy).toHaveBeenNthCalledWith(1, "m");
      expect(spy).toHaveBeenNthCalledWith(2, "[s] m", { a: 1 });
    }
  );
});

describe("installGlobalErrorHandlers", () => {
  type Handler = (error: unknown, isFatal?: boolean) => void;
  type Tracker = {
    onUnhandled: (id: number, rejection: unknown) => void;
    onHandled: (id: number) => void;
    allRejections: boolean;
  };
  const globals = globalThis as {
    ErrorUtils?: unknown;
    HermesInternal?: unknown;
    __DEV__?: boolean;
  };
  const saved = { ...globals };
  let current: Handler;
  let tracker: Tracker | undefined;
  const previous = jest.fn<void, [unknown, boolean | undefined]>();

  beforeEach(() => {
    current = previous;
    tracker = undefined;
    globals.ErrorUtils = {
      getGlobalHandler: () => current,
      setGlobalHandler: (handler: Handler) => {
        current = handler;
      },
    };
    globals.HermesInternal = {
      enablePromiseRejectionTracker: (options: Tracker) => {
        tracker = options;
      },
    };
  });
  afterEach(() => {
    globals.ErrorUtils = saved.ErrorUtils;
    globals.HermesInternal = saved.HermesInternal;
    globals.__DEV__ = saved.__DEV__;
  });

  const collect = () => {
    const entries: LogEntry[] = [];
    const logger = createLogger({
      sink: (entry) => void entries.push(entry),
      includeDetails: true,
    });
    return { entries, logger };
  };

  it("logs uncaught errors, reports them and chains to the previous handler", () => {
    const { entries, logger } = collect();
    const onError = jest.fn();
    const handlers = installGlobalErrorHandlers({
      logger,
      onError,
      trackRejections: true,
    });
    expect(handlers).toMatchObject({
      isHandlingErrors: true,
      isTrackingRejections: true,
    });
    const error = new Error("boom");
    current(error, true);
    current("plain", undefined);
    expect(entries.map((e) => e.message)).toEqual([
      "Fatal JavaScript error",
      "Uncaught JavaScript error",
    ]);
    expect(onError).toHaveBeenCalledWith(error, {
      isFatal: true,
      source: "global",
    });
    expect(previous).toHaveBeenCalledWith(error, true);
    expect(previous).toHaveBeenCalledWith("plain", undefined);

    expect(tracker?.allRejections).toBe(true);
    tracker?.onUnhandled(1, new Error("lost"));
    tracker?.onHandled(1);
    expect(entries.map((e) => e.message).slice(2)).toEqual([
      "Unhandled promise rejection",
      "Promise rejection handled late",
    ]);
    expect(onError).toHaveBeenLastCalledWith(expect.any(Error), {
      isFatal: false,
      source: "promise",
    });

    handlers.uninstall();
    expect(current).toBe(previous);
    tracker?.onUnhandled(2, "x");
    tracker?.onHandled(2);
    expect(entries).toHaveLength(4);
  });

  it("keeps React Native's own tracker in development by default", () => {
    const { logger } = collect();
    expect(installGlobalErrorHandlers({ logger }).isTrackingRejections).toBe(
      false
    );
    expect(tracker).toBeUndefined();
  });

  it("tracks rejections in production by default", () => {
    globals.__DEV__ = false;
    const { logger } = collect();
    expect(installGlobalErrorHandlers({ logger }).isTrackingRejections).toBe(
      true
    );
  });

  it("survives a throwing reporter and a later handler", () => {
    const { logger } = collect();
    const handlers = installGlobalErrorHandlers({
      logger,
      onError: () => {
        throw new Error("reporter");
      },
    });
    expect(() => current(new Error("x"))).not.toThrow();
    const later: Handler = jest.fn();
    current = later;
    handlers.uninstall();
    // Someone set a handler after ours: theirs stays.
    expect(current).toBe(later);
  });

  it("does nothing where the runtime has neither hook", () => {
    globals.ErrorUtils = undefined;
    globals.HermesInternal = null;
    const { logger } = collect();
    const handlers = installGlobalErrorHandlers({
      logger,
      trackRejections: true,
    });
    expect(handlers).toMatchObject({
      isHandlingErrors: false,
      isTrackingRejections: false,
    });
    expect(() => handlers.uninstall()).not.toThrow();
  });
});
