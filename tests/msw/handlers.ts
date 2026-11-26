import { http, HttpResponse } from "msw";
import type { ArtworkListResponse } from "@/types/api";
import type { ArtworkListItem } from "@/types/artwork";

/** Cursor the first page hands back; the second page is keyed on this value. */
export const PAGE_TWO_CURSOR = "cursor-page-2";

function makeItem(id: string, title: string): ArtworkListItem {
  return {
    id,
    slug: title.toLowerCase().replace(/\s+/g, "-"),
    title,
    medium: "Ink",
    type: "personal",
    nsfw: false,
    completionDate: "2026-01-01T00:00:00.000Z",
    coverImage: { publicId: `bushart/artworks/${id}`, width: 100, height: 100 },
    descriptionPreview: null,
    tagSlugs: [],
  };
}

/** Deterministic three-item feed so request-count assertions stay stable. */
export function makeArtworkListItems(): ArtworkListItem[] {
  return [makeItem("msw-1", "Art 1"), makeItem("msw-2", "Art 2"), makeItem("msw-3", "Art 3")];
}

/** Two-page cursor sequence: page 1 has a next cursor, page 2 ends the feed. */
export function pageForCursor(cursor: string | null): ArtworkListResponse {
  const items = makeArtworkListItems();
  if (cursor === PAGE_TWO_CURSOR) {
    return { items: items.slice(2), nextCursor: null, hasMore: false };
  }
  return { items: items.slice(0, 2), nextCursor: PAGE_TWO_CURSOR, hasMore: true };
}

export const handlers = [
  http.get("*/api/artworks", ({ request }) => {
    const cursor = new URL(request.url).searchParams.get("cursor");
    return HttpResponse.json(pageForCursor(cursor));
  }),
];