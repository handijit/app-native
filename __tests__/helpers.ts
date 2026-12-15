import { createApiError } from "@handijitcom/api-client/errors";

export const problem = (status: number): Error =>
  createApiError({
    kind: "problem",
    status,
    method: "POST",
    path: "/auth/refresh",
    message: "",
    fields: [],
    extensions: {},
    name: "HandijitApiError",
  } as never);

export const unexpected = (status: number): Error =>
  createApiError({
    kind: "unexpected-response",
    status,
    method: "POST",
    path: "/auth/refresh",
    message: "",
    name: "HandijitApiError",
  } as never);

export const networkError = (): Error =>
  createApiError({
    kind: "network",
    method: "GET",
    path: "/x",
    message: "",
    name: "HandijitApiError",
  } as never);

export const timeoutError = (): Error =>
  createApiError({
    kind: "timeout",
    timeoutMs: 15000,
    method: "GET",
    path: "/x",
    message: "",
    name: "HandijitApiError",
  } as never);

/** A promise the test resolves or rejects by hand. */
export const deferred = <T>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
} => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};
