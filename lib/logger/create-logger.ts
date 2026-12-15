import { isDevelopment } from "../native/js-runtime";
import consoleSink from "./console-sink";
import type { LogLevel, LogSink } from "./log.types";
import redact from "./redact";
import redactValue from "./redact-value";

const LEVEL_RANK: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

type LogMethod = (message: string, details?: unknown) => void;

export type Logger = {
  debug: LogMethod;
  info: LogMethod;
  warn: LogMethod;
  error: LogMethod;
  /** A logger with the same settings whose scope is `<scope>:<name>` (or `name`). */
  child: (name: string) => Logger;
};

export type LoggerOptions = {
  /** The lowest level written. Default: `"debug"` in development, `"warn"` in production. */
  level?: LogLevel;
  /** Where entries go. Default: the console in development, nowhere in production. */
  sink?: LogSink;
  /** A name before every message, e.g. `"session"`. */
  scope?: string;
  /** Whether entries carry their details. Default: in development only. */
  includeDetails?: boolean;
};

const noopSink: LogSink = () => undefined;

/**
 * A logger whose every message and detail passes the redactor before any sink sees it. Messages
 * are English; details are any value (an error, a response) and stay off production builds.
 */
const createLogger = ({
  level,
  sink,
  scope,
  includeDetails,
}: LoggerOptions = {}): Logger => {
  const isDev = isDevelopment();
  const minimum = LEVEL_RANK[level ?? (isDev ? "debug" : "warn")];
  const target = sink ?? (isDev ? consoleSink : noopSink);
  const withDetails = includeDetails ?? isDev;

  const write =
    (entryLevel: LogLevel): LogMethod =>
    (message, details) => {
      if (LEVEL_RANK[entryLevel] < minimum) return;
      try {
        target({
          level: entryLevel,
          message: redact(String(message)),
          ...(scope === undefined ? {} : { scope }),
          ...(withDetails && details !== undefined
            ? { details: redactValue(details) }
            : {}),
          time: Date.now(),
        });
      } catch {
        // Logging must never break the code that logs; a failing sink loses this line only.
      }
    };

  return {
    debug: write("debug"),
    info: write("info"),
    warn: write("warn"),
    error: write("error"),
    child: (name) =>
      createLogger({
        level: level ?? (isDev ? "debug" : "warn"),
        sink: target,
        scope: scope === undefined ? name : `${scope}:${name}`,
        includeDetails: withDetails,
      }),
  };
};

export default createLogger;
