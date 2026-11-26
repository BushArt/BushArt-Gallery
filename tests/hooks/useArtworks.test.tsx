import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { useArtworks } from "@/hooks/useArtworks";
import type { FilterState } from "@/hooks/useFilters";
import { PAGE_TWO_CURSOR, pageForCursor } from "../msw/handlers";
import { server } from "../msw/server";

const baseFilters: FilterState = {
  tags: [],
  year: null,
  medium: "",
  type: "",
  nsfw: "exclude",
  sort: "recent",
};

// Records the cursor of every request the shared handler serves, so tests can
// assert which pages were (not) fetched without mocking fetch per file.
const cursorCalls: string[] = [];

beforeEach(() => {
  cursorCalls.length = 0;
  server.use(
    http.get("*/api/artworks", ({ request }) => {
      const cursor = new URL(request.url).searchParams.get("cursor");
      cursorCalls.push(cursor ?? "");
      return HttpResponse.json(pageForCursor(cursor));
    }),
  );
});

describe("useArtworks", () => {
  it("does not load more while the initial fetch is in flight", async () => {
    let releaseFirst!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    server.use(
      http.get("*/api/artworks", async ({ request }) => {
        const cursor = new URL(request.url).searchParams.get("cursor");
        if (cursor === null) {
          await gate;
        }
        cursorCalls.push(cursor ?? "");
        return HttpResponse.json(pageForCursor(cursor));
      }),
    );

    const { result, rerender } = renderHook(
      ({ filters }) => useArtworks({ filters }),
      { initialProps: { filters: baseFilters } },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(true));

    act(() => {
      result.current.loadMore();
    });

    act(() => {
      releaseFirst();
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.items).toHaveLength(2);
    expect(cursorCalls).not.toContain(PAGE_TWO_CURSOR);

    rerender({ filters: { ...baseFilters, year: 2023 } });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(cursorCalls).not.toContain(PAGE_TWO_CURSOR);
  });

  it("ignores an append that resolves after filters change", async () => {
    let releaseAppend!: () => void;
    const appendGate = new Promise<void>((resolve) => {
      releaseAppend = resolve;
    });

    server.use(
      http.get("*/api/artworks", async ({ request }) => {
        const cursor = new URL(request.url).searchParams.get("cursor");
        cursorCalls.push(cursor ?? "");
        if (cursor === PAGE_TWO_CURSOR) {
          await appendGate;
        }
        return HttpResponse.json(pageForCursor(cursor));
      }),
    );

    const { result, rerender } = renderHook(
      ({ filters }) => useArtworks({ filters }),
      { initialProps: { filters: baseFilters } },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.items).toHaveLength(2);

    act(() => {
      result.current.loadMore();
    });
    await waitFor(() => expect(result.current.isLoadingMore).toBe(true));

    // A filter change starts a newer fetch; the in-flight append is now stale.
    rerender({ filters: { ...baseFilters, year: 2023 } });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      releaseAppend();
    });
    await act(async () => {});

    expect(cursorCalls).toContain(PAGE_TWO_CURSOR);
    expect(result.current.items).toHaveLength(2);
    expect(result.current.items.some((item) => item.id === "msw-3")).toBe(false);
  });

  it("does not refetch when filters is re-created with identical values", async () => {
    const { result, rerender } = renderHook(
      ({ filters }) => useArtworks({ filters }),
      { initialProps: { filters: baseFilters } },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const callsAfterInitialLoad = cursorCalls.length;

    // New object identity, same values — must not trigger a refetch (flicker regression).
    rerender({ filters: { ...baseFilters } });
    await act(async () => {});

    expect(cursorCalls.length).toBe(callsAfterInitialLoad);
  });

  it("marks network errors as retryable", async () => {
    server.use(http.get("*/api/artworks", () => HttpResponse.error()));

    const { result } = renderHook(() => useArtworks({ filters: baseFilters }));

    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.isRetryable).toBe(true);
  });

  it("marks 4xx errors as non-retryable", async () => {
    server.use(
      http.get("*/api/artworks", () =>
        HttpResponse.json({ error: { message: "Bad request" } }, { status: 400 }),
      ),
    );

    const { result } = renderHook(() => useArtworks({ filters: baseFilters }));

    await waitFor(() => expect(result.current.error).toBe("Bad request"));
    expect(result.current.isRetryable).toBe(false);
  });
});
