import { afterAll, afterEach, beforeAll } from "vitest";
import { server } from "./server";

const BASE_URL = "http://localhost";

beforeAll(() => {
  // Scoped strictness: unhandled `/api/**` requests fail with an actionable
  // error (add a shared handler or a per-test `server.use(...)`); non-API
  // requests pass through. Tests that stub global fetch bypass MSW entirely.
  server.listen({
    onUnhandledRequest: (request) => {
      const url = new URL(request.url);
      if (url.pathname.startsWith("/api/")) {
        throw new Error(
          `Unhandled ${request.method} ${url.pathname}${url.search} in a component/hook test. ` +
            "Add a shared handler in tests/msw/handlers.ts or a per-test server.use(...).",
        );
      }
    },
  });

  // Node's fetch (undici) rejects relative URLs, but the hooks fetch "/api/...".
  // Resolve relative inputs against a base before MSW's interceptor parses the
  // Request, so the shared handlers match without per-file absolute URLs.
  const mswFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === "string" && input.startsWith("/")
        ? new URL(input, BASE_URL).toString()
        : input;
    const { signal, ...rest } = init ?? {};
    // jsdom's AbortSignal is not a Node AbortSignal, so it cannot be handed to
    // undici. Drop it from the RequestInit and bridge abort at the promise level
    // so cancellation still rejects with an AbortError the hooks recognise.
    const request = mswFetch(url, rest);
    if (!signal) return request;
    if (signal.aborted) {
      return Promise.reject(new DOMException("Aborted", "AbortError"));
    }
    return new Promise<Response>((resolve, reject) => {
      const onAbort = () => reject(new DOMException("Aborted", "AbortError"));
      signal.addEventListener("abort", onAbort, { once: true });
      request.then(
        (response) => {
          signal.removeEventListener("abort", onAbort);
          resolve(response);
        },
        (error) => {
          signal.removeEventListener("abort", onAbort);
          reject(error);
        },
      );
    });
  }) as typeof globalThis.fetch;
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});