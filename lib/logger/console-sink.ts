import type { LogEntry } from "./log.types";

/** Writes entries to the console; the default sink of a development build. */
const consoleSink = ({ level, message, scope, details }: LogEntry): void => {
  const line = scope === undefined ? message : `[${scope}] ${message}`;
  /* eslint-disable no-console -- the console sink is the one place the console is written */
  const write =
    level === "error"
      ? console.error
      : level === "warn"
        ? console.warn
        : level === "info"
          ? console.info
          : console.debug;
  /* eslint-enable no-console */
  if (details === undefined) write(line);
  else write(line, details);
};

export default consoleSink;
