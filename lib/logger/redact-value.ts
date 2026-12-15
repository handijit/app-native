import redact from "./redact";

/** Property names whose values are secrets or personal data whatever they hold. */
const SENSITIVE_KEY_PATTERN =
  /token|password|passwd|secret|authorization|cookie|api[_-]?key|verifier|otp|pin$|iban|e-?mail|phone/i;
const MAX_DEPTH = 6;
const MAX_ITEMS = 50;

const walk = (value: unknown, ancestors: object[]): unknown => {
  if (typeof value === "string") return redact(value);
  if (
    value === null ||
    value === undefined ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (typeof value === "bigint") return `${value}n`;
  if (typeof value === "function") return "[function]";
  if (typeof value === "symbol") return redact(value.toString());
  // Only objects remain.
  if (ancestors.includes(value)) return "[circular]";
  if (ancestors.length >= MAX_DEPTH) return "[depth]";
  const path = [...ancestors, value];

  if (Array.isArray(value)) {
    const items = value
      .slice(0, MAX_ITEMS)
      .map((item: unknown) => walk(item, path));
    if (value.length > MAX_ITEMS)
      items.push(`[${value.length - MAX_ITEMS} more]`);
    return items;
  }

  const result: Record<string, unknown> = {};
  if (value instanceof Error) {
    // name, message and stack are not enumerable; an ApiError's fields are.
    result.name = value.name;
    result.message = redact(value.message);
    if (typeof value.stack === "string") result.stack = redact(value.stack);
    if (value.cause !== undefined) result.cause = walk(value.cause, path);
  }
  let count = 0;
  for (const key of Object.keys(value)) {
    if (count === MAX_ITEMS) {
      result["[more]"] = `${Object.keys(value).length - MAX_ITEMS} keys`;
      break;
    }
    count += 1;
    let item: unknown;
    try {
      item = (value as Record<string, unknown>)[key];
    } catch {
      // A throwing getter must not take the logger down with it.
      result[key] = "[unreadable]";
      continue;
    }
    result[key] = SENSITIVE_KEY_PATTERN.test(key)
      ? "[redacted]"
      : walk(item, path);
  }
  return result;
};

/**
 * A copy of `value` safe to log: strings go through `redact`, properties named like secrets or
 * personal data (`token`, `password`, `email`, `phone`, `iban`…) become `"[redacted]"`, errors
 * keep their name, message, stack and cause, and cycles, depth and size are bounded.
 */
const redactValue = (value: unknown): unknown => walk(value, []);

export default redactValue;
