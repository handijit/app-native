// Every quantifier below is bounded or works on a class the next token cannot match, so a
// hostile log line cannot make a pattern backtrack (NPM_PACKAGE §9: no ReDoS).

/** A JSON Web Token: three base64url parts, the first one a JSON object (`eyJ`). */
const JWT_PATTERN = /\beyJ[\w-]{2,4096}\.[\w-]{2,8192}\.[\w-]{0,4096}/g;
/** The credentials of an `Authorization` header. */
const AUTH_SCHEME_PATTERN = /\b(Bearer|Basic)\s+[\w.~+/=-]{1,8192}/gi;
/** `token=…`, `"password": "…"`, `refresh_token: …` in a query string, JSON or prose. */
const SECRET_PAIR_PATTERN =
  /\b((?:access|refresh|id)[_-]?token|token|password|passwd|secret|client[_-]?secret|api[_-]?key|authorization|cookie|code[_-]?verifier|otp)(["']?\s{0,4}[:=]\s{0,4}["']?)(?!(?:Bearer|Basic)\s)[^\s"'&,;}]{1,8192}/gi;
const EMAIL_PATTERN = /[\w.%+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63}){1,8}/g;
/** An IBAN, compact or in groups of four (`TR12 0006 2000 …`). */
const IBAN_PATTERN =
  /\b[A-Z]{2}\d{2}(?: ?[A-Z\d]{4}){2,7}(?: ?[A-Z\d]{1,4})?\b/gi;
/** An international number written with `+` and 8 to 15 digits. */
const INTERNATIONAL_PHONE_PATTERN = /\+\d(?:[\s.-]?\d){7,14}/g;
/** A Turkish number: `05xx xxx xx xx`, `5xxxxxxxxx`, `(212) 555 12 34`, `90 5xx …`. */
const TURKISH_PHONE_PATTERN =
  /(^|[^\w+])(?:90[\s.-]?|0)?\(?[2-5]\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}(?!\w)/g;

/**
 * Masks what must never reach a log: JWTs, bearer and basic credentials, secret-looking
 * `key=value` pairs, e-mail addresses, IBANs and phone numbers. Order matters: a token may hold
 * digits that look like a phone number, an IBAN digits that look like one too.
 */
const redact = (text: string): string =>
  text
    .replace(JWT_PATTERN, "[jwt]")
    .replace(AUTH_SCHEME_PATTERN, "$1 [redacted]")
    .replace(SECRET_PAIR_PATTERN, "$1$2[redacted]")
    .replace(EMAIL_PATTERN, "[email]")
    .replace(IBAN_PATTERN, "[iban]")
    .replace(INTERNATIONAL_PHONE_PATTERN, "[phone]")
    .replace(TURKISH_PHONE_PATTERN, "$1[phone]");

export default redact;
