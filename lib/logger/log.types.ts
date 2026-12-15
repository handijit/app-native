/** Severity, lowest first. */
export type LogLevel = "debug" | "info" | "warn" | "error";

/** One log line as a sink receives it: already redacted. */
export type LogEntry = {
  level: LogLevel;
  /** English, redacted. */
  message: string;
  /** The logger's scope, e.g. `"session"`. */
  scope?: string;
  /** Redacted details; absent in production builds unless `includeDetails` is set. */
  details?: unknown;
  /** `Date.now()` when the line was written. */
  time: number;
};

/**
 * Where entries go: the console, a file, a crash reporter. A sink must not throw; if it does,
 * the logger drops the error. A file sink can be added later behind this same type.
 */
export type LogSink = (entry: LogEntry) => void;
