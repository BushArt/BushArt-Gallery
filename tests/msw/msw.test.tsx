import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "./server";

describe("MSW test layer", () => {
  it("resolves relative /api requests through the fetch bridge", async () => {
    const response = await fetch("/api/artworks");
    expect(response.ok).toBe(true);
    expect((await response.json()).items).toHaveLength(2);
  });

  it("fails unhandled /api requests with a 500", async () => {
    const response = await fetch("/api/does-not-exist");
    expect(response.status).toBe(500);
    expect(response.statusText).toBe("Unhandled Exception");
  });

  it("bridges AbortSignal cancellation", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get("*/api/artworks", async () => {
        await gate;
        return HttpResponse.json({ items: [], nextCursor: null, hasMore: false });
      }),
    );

    const controller = new AbortController();
    const pending = fetch("/api/artworks", { signal: controller.signal });
    controller.abort();

    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    release();
  });

  it("lets non-API requests pass through", async () => {
    const response = await fetch("data:text/plain,hello");
    expect(await response.text()).toBe("hello");
  });
});