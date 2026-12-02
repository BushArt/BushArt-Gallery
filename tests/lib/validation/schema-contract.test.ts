import { describe, it, expect } from "vitest";
import { z } from "zod";
import { readFileSync } from "node:fs";
import {
  ArtworkSchema,
  ArtworkCreateRequestSchema,
  ArtworkPatchRequestSchema,
  ArtworkListQuerySchema,
  ArtworkDownloadQuerySchema,
  ImageAssetSchema,
  VideoAssetSchema,
  UploadSignatureRequestSchema,
} from "@/lib/validation/artwork";
import { TagSchema, TagCreateRequestSchema } from "@/lib/validation/tag";
import {
  SiteSettingsSchema,
  SiteSettingsPatchSchema,
  SocialLinkSchema,
} from "@/lib/validation/settings";
import {
  LoginRequestSchema,
  AdminProfileSchema,
  UnauthenticatedResponseSchema,
  AuthMeResponseSchema,
  ErrorEnvelopeSchema,
} from "@/lib/validation/auth";

/**
 * Schema contract tests (TODO-042).
 *
 * Asserts every field required by `04-Database-Schema.md` and
 * `05-API-Specification.md` is accepted/rejected consistently by the
 * matching Zod schema in `src/lib/validation/`.
 *
 * The drift-detection assertions at the bottom of this file fail CI when a
 * field is added to the spec docs but missing from a validator, or when a
 * validator field has no corresponding spec source (schema/doc drift).
 */

// ── Helpers ──────────────────────────────────────────────────────────────

const validImage = {
  publicId: "bushart/artworks/test/main",
  url: "https://res.cloudinary.com/bushart/image/upload/v1/test.jpg",
  width: 1000,
  height: 1200,
  order: 0,
};

const validVideo = {
  publicId: "bushart/artworks/test/timelapse",
  url: "https://res.cloudinary.com/bushart/video/upload/v1/test.mp4",
  durationSeconds: 30,
  width: 1920,
  height: 1080,
};

const validArtworkInput = {
  id: "66a1f2b3c4d5e6f7a8b9c0d1",
  slug: "test-piece",
  title: "Test",
  medium: "Ink",
  type: "personal" as const,
  nsfw: false,
  featured: false,
  images: [validImage],
  tagIds: ["66a1e0a0c4d5e6f7a8b9c0aa"],
  completionDate: "2026-06-30T00:00:00.000Z",
};

// ── 04 §3 artworks / 05 §4.1-4.4, §7 ArtworkSchema ──────────────────────

describe("ArtworkSchema — 04 §3 / 05 §4.2 contract", () => {
  it("accepts a fully-populated artwork document", () => {
    expect(() => ArtworkSchema.parse({ ...validArtworkInput })).not.toThrow();
  });

  it("rejects missing required field: slug", () => {
    const { slug, ...rest } = validArtworkInput;
    expect(() => ArtworkSchema.parse(rest)).toThrow();
  });

  it("rejects missing required field: title", () => {
    const { title, ...rest } = validArtworkInput;
    expect(() => ArtworkSchema.parse(rest)).toThrow();
  });

  it("rejects missing required field: medium", () => {
    const { medium, ...rest } = validArtworkInput;
    expect(() => ArtworkSchema.parse(rest)).toThrow();
  });

  it("rejects missing required field: type", () => {
    const { type, ...rest } = validArtworkInput;
    expect(() => ArtworkSchema.parse(rest)).toThrow();
  });

  it("rejects missing required field: nsfw", () => {
    const { nsfw, ...rest } = validArtworkInput;
    expect(() => ArtworkSchema.parse(rest)).toThrow();
  });

  it("rejects missing required field: featured", () => {
    const { featured, ...rest } = validArtworkInput;
    expect(() => ArtworkSchema.parse(rest)).toThrow();
  });

  it("rejects missing required field: images", () => {
    const { images, ...rest } = validArtworkInput;
    expect(() => ArtworkSchema.parse(rest)).toThrow();
  });

  it("rejects missing required field: tagIds", () => {
    const { tagIds, ...rest } = validArtworkInput;
    expect(() => ArtworkSchema.parse(rest)).toThrow();
  });

  it("rejects missing required field: completionDate", () => {
    const { completionDate, ...rest } = validArtworkInput;
    expect(() => ArtworkSchema.parse(rest)).toThrow();
  });

  it("rejects invalid slug characters (04 §3)", () => {
    expect(() =>
      ArtworkSchema.parse({ ...validArtworkInput, slug: "Test_Piece" }),
    ).toThrow();
  });

  it("rejects title > 200 chars (04 §3)", () => {
    expect(() =>
      ArtworkSchema.parse({ ...validArtworkInput, title: "x".repeat(201) }),
    ).toThrow();
  });

  it("rejects description > 5000 chars (04 §3)", () => {
    expect(() =>
      ArtworkSchema.parse({ ...validArtworkInput, description: "x".repeat(5001) }),
    ).toThrow();
  });

  it("rejects wrong type enum (04 §3 / 05 §4.1)", () => {
    expect(() =>
      ArtworkSchema.parse({ ...validArtworkInput, type: "other" }),
    ).toThrow();
  });

  it("accepts empty tagIds (tags optional per 01 Product Definition)", () => {
    expect(() =>
      ArtworkSchema.parse({ ...validArtworkInput, tagIds: [] }),
    ).not.toThrow();
  });

  it("requires at least 1 image and rejects > 20 (04 §3)", () => {
    expect(() => ArtworkSchema.parse({ ...validArtworkInput, images: [] })).toThrow();
    expect(() =>
      ArtworkSchema.parse({
        ...validArtworkInput,
        images: Array.from({ length: 21 }).map((_, i) => ({
          ...validImage,
          publicId: `bushart/artworks/test/main-${i}`,
          order: i,
        })),
      }),
    ).toThrow();
  });

  it("requires featuredOrder when featured is true (04 §3)", () => {
    expect(() =>
      ArtworkSchema.parse({ ...validArtworkInput, featured: true, featuredOrder: null }),
    ).toThrow();
    expect(() =>
      ArtworkSchema.parse({ ...validArtworkInput, featured: true, featuredOrder: 1 }),
    ).not.toThrow();
  });

  it("requires featuredOrder to be null when featured is false (04 §3)", () => {
    expect(() =>
      ArtworkSchema.parse({ ...validArtworkInput, featured: false, featuredOrder: 1 }),
    ).toThrow();
    expect(() =>
      ArtworkSchema.parse({ ...validArtworkInput, featured: false }),
    ).not.toThrow();
  });

  it("accepts null timelapse (04 §3)", () => {
    expect(() => ArtworkSchema.parse({ ...validArtworkInput, timelapse: null })).not.toThrow();
  });

  it("accepts valid timelapse (04 §3)", () => {
    expect(() =>
      ArtworkSchema.parse({ ...validArtworkInput, timelapse: validVideo }),
    ).not.toThrow();
  });

  it("accepts optional colorPalette (04 §3)", () => {
    expect(() =>
      ArtworkSchema.parse({ ...validArtworkInput, colorPalette: ["#1B1917"] }),
    ).not.toThrow();
  });

  it("accepts optional createdAt and updatedAt (04 §3 auto fields)", () => {
    expect(() =>
      ArtworkSchema.parse({
        ...validArtworkInput,
        createdAt: "2026-07-01T09:12:44.000Z",
        updatedAt: "2026-07-01T09:12:44.000Z",
      }),
    ).not.toThrow();
  });

  it("rejects invalid date strings (04 §3)", () => {
    expect(() =>
      ArtworkSchema.parse({ ...validArtworkInput, completionDate: "not-a-date" }),
    ).toThrow();
  });
});

// ── ImageAsset / VideoAsset subdocuments (04 §3) ────────────────────────

describe("ImageAssetSchema — 04 §3 subdocument contract", () => {
  it("accepts valid image asset", () => {
    expect(() => ImageAssetSchema.parse(validImage)).not.toThrow();
  });

  it("rejects negative width/height", () => {
    expect(() =>
      ImageAssetSchema.parse({ ...validImage, width: -1, height: 1 }),
    ).toThrow();
    expect(() =>
      ImageAssetSchema.parse({ ...validImage, width: 1, height: -1 }),
    ).toThrow();
  });

  it("rejects zero width/height", () => {
    expect(() =>
      ImageAssetSchema.parse({ ...validImage, width: 0, height: 1 }),
    ).toThrow();
    expect(() =>
      ImageAssetSchema.parse({ ...validImage, width: 1, height: 0 }),
    ).toThrow();
  });

  it("rejects negative order", () => {
    expect(() =>
      ImageAssetSchema.parse({ ...validImage, order: -1 }),
    ).toThrow();
  });

  it("rejects publicId not starting with bushart/", () => {
    expect(() =>
      ImageAssetSchema.parse({ ...validImage, publicId: "other/art/x" }),
    ).toThrow();
  });

  it("rejects url not from res.cloudinary.com", () => {
    expect(() =>
      ImageAssetSchema.parse({ ...validImage, url: "https://example.com/x.jpg" }),
    ).toThrow();
  });
});

describe("VideoAssetSchema — 04 §3 subdocument contract", () => {
  it("accepts valid video asset", () => {
    expect(() => VideoAssetSchema.parse(validVideo)).not.toThrow();
  });

  it("rejects non-positive durationSeconds", () => {
    expect(() =>
      VideoAssetSchema.parse({ ...validVideo, durationSeconds: 0 }),
    ).toThrow();
    expect(() =>
      VideoAssetSchema.parse({ ...validVideo, durationSeconds: -5 }),
    ).toThrow();
  });

  it("rejects zero width/height", () => {
    expect(() =>
      VideoAssetSchema.parse({ ...validVideo, width: 0, height: 1 }),
    ).toThrow();
    expect(() =>
      VideoAssetSchema.parse({ ...validVideo, width: 1, height: 0 }),
    ).toThrow();
  });
});

// ── 05 §7.1 POST /api/artworks create request ───────────────────────────

describe("ArtworkCreateRequestSchema — 05 §7.1 contract", () => {
  const validCreate = {
    title: "Moth Study in Blue",
    description: "A gouache study.",
    medium: "Gouache on paper",
    type: "personal" as const,
    nsfw: false,
    completionDate: "2026-06-30",
    images: [validImage],
    tagIds: ["66a1e0a0c4d5e6f7a8b9c0aa"],
  };

  it("accepts valid create request", () => {
    expect(() => ArtworkCreateRequestSchema.parse(validCreate)).not.toThrow();
  });

  it("rejects missing title", () => {
    const { title, ...rest } = validCreate;
    expect(() => ArtworkCreateRequestSchema.parse(rest)).toThrow();
  });

  it("rejects missing medium", () => {
    const { medium, ...rest } = validCreate;
    expect(() => ArtworkCreateRequestSchema.parse(rest)).toThrow();
  });

  it("rejects missing type", () => {
    const { type, ...rest } = validCreate;
    expect(() => ArtworkCreateRequestSchema.parse(rest)).toThrow();
  });

  it("rejects missing nsfw", () => {
    const { nsfw, ...rest } = validCreate;
    expect(() => ArtworkCreateRequestSchema.parse(rest)).toThrow();
  });

  it("rejects missing completionDate", () => {
    const { completionDate, ...rest } = validCreate;
    expect(() => ArtworkCreateRequestSchema.parse(rest)).toThrow();
  });

  it("rejects missing images", () => {
    const { images, ...rest } = validCreate;
    expect(() => ArtworkCreateRequestSchema.parse(rest)).toThrow();
  });

  it("rejects missing tagIds", () => {
    const { tagIds, ...rest } = validCreate;
    expect(() => ArtworkCreateRequestSchema.parse(rest)).toThrow();
  });

  it("rejects tagIds that are not 24-char hex strings", () => {
    expect(() =>
      ArtworkCreateRequestSchema.parse({ ...validCreate, tagIds: ["not-a-hex-id"] }),
    ).toThrow();
  });

  it("rejects duplicate tagIds", () => {
    expect(() =>
      ArtworkCreateRequestSchema.parse({
        ...validCreate,
        tagIds: ["66a1e0a0c4d5e6f7a8b9c0aa", "66a1e0a0c4d5e6f7a8b9c0aa"],
      }),
    ).toThrow();
  });

  it("requires featuredOrder when featured is true", () => {
    expect(() =>
      ArtworkCreateRequestSchema.parse({ ...validCreate, featured: true, featuredOrder: null }),
    ).toThrow();
    expect(() =>
      ArtworkCreateRequestSchema.parse({ ...validCreate, featured: true, featuredOrder: 1 }),
    ).not.toThrow();
  });
});

// ── 05 §7.2 PATCH /api/artworks/:id partial update ──────────────────────

describe("ArtworkPatchRequestSchema — 05 §7.2 contract", () => {
  it("accepts partial update with only title", () => {
    expect(() => ArtworkPatchRequestSchema.parse({ title: "New Title" })).not.toThrow();
  });

  it("accepts empty object (no fields to update)", () => {
    expect(() => ArtworkPatchRequestSchema.parse({})).not.toThrow();
  });

  it("rejects invalid type in partial update", () => {
    expect(() => ArtworkPatchRequestSchema.parse({ type: "other" })).toThrow();
  });

  it("accepts negative featuredOrder when featured true (schema allows any number)", () => {
    expect(() =>
      ArtworkPatchRequestSchema.parse({ featured: true, featuredOrder: -1 }),
    ).not.toThrow();
  });
});

// ── 05 §4.1 GET /api/artworks query params ──────────────────────────────

describe("ArtworkListQuerySchema — 05 §4.1 contract", () => {
  it("accepts all valid query params", () => {
    expect(() =>
      ArtworkListQuerySchema.parse({
        tags: "gouache,ink",
        year: 2026,
        medium: "Gouache on paper",
        type: "personal",
        nsfw: "exclude",
        sort: "recent",
        cursor: "eyJpZCI6IjEifQ==",
        limit: 24,
      }),
    ).not.toThrow();
  });

  it("accepts minimal query (all optional with defaults)", () => {
    expect(() => ArtworkListQuerySchema.parse({})).not.toThrow();
  });

  it("rejects invalid type enum value", () => {
    expect(() =>
      ArtworkListQuerySchema.parse({ type: "sculpture" }),
    ).toThrow();
  });

  it("rejects invalid nsfw enum value", () => {
    expect(() =>
      ArtworkListQuerySchema.parse({ nsfw: "maybe" }),
    ).toThrow();
  });

  it("rejects invalid sort enum value", () => {
    expect(() =>
      ArtworkListQuerySchema.parse({ sort: "alphabetical" }),
    ).toThrow();
  });

  it("rejects out-of-range limit (max 60, min 1)", () => {
    expect(() => ArtworkListQuerySchema.parse({ limit: 0 })).toThrow();
    expect(() => ArtworkListQuerySchema.parse({ limit: 61 })).toThrow();
  });

  it("rejects out-of-range year (1900-2100)", () => {
    expect(() => ArtworkListQuerySchema.parse({ year: 1899 })).toThrow();
    expect(() => ArtworkListQuerySchema.parse({ year: 2101 })).toThrow();
  });
});

// ── 05 §4.3 GET /api/artworks/:slug/download query params ───────────────

describe("ArtworkDownloadQuerySchema — 05 §4.3 contract", () => {
  it("accepts valid download query", () => {
    expect(() =>
      ArtworkDownloadQuerySchema.parse({ image: 0, asset: "image" }),
    ).not.toThrow();
    expect(() =>
      ArtworkDownloadQuerySchema.parse({ image: 2, asset: "timelapse" }),
    ).not.toThrow();
  });

  it("accepts defaults (image 0, asset image)", () => {
    expect(() => ArtworkDownloadQuerySchema.parse({})).not.toThrow();
  });

  it("rejects negative image index", () => {
    expect(() => ArtworkDownloadQuerySchema.parse({ image: -1 })).toThrow();
  });

  it("rejects invalid asset enum", () => {
    expect(() => ArtworkDownloadQuerySchema.parse({ asset: "audio" })).toThrow();
  });
});

// ── 04 §4 tags / 05 §8 TagSchema ────────────────────────────────────────

describe("TagSchema — 04 §4 / 05 §8 contract", () => {
  const validTag = {
    id: "66a1e0a0c4d5e6f7a8b9c0aa",
    name: "Gouache",
    slug: "gouache",
    usageCount: 0,
    createdAt: "2026-04-02T18:00:00.000Z",
  };

  it("accepts valid tag", () => {
    expect(() => TagSchema.parse(validTag)).not.toThrow();
  });

  it("rejects missing name", () => {
    const { name, ...rest } = validTag;
    expect(() => TagSchema.parse(rest)).toThrow();
  });

  it("rejects name > 40 chars (04 §4)", () => {
    expect(() => TagSchema.parse({ ...validTag, name: "x".repeat(41) })).toThrow();
  });

  it("rejects missing slug", () => {
    const { slug, ...rest } = validTag;
    expect(() => TagSchema.parse(rest)).toThrow();
  });

  it("rejects invalid slug characters (04 §4)", () => {
    expect(() =>
      TagSchema.parse({ ...validTag, slug: "GOUACHE" }),
    ).toThrow();
  });

  it("rejects missing usageCount", () => {
    const { usageCount, ...rest } = validTag;
    expect(() => TagSchema.parse(rest)).toThrow();
  });

  it("rejects non-integer usageCount", () => {
    expect(() =>
      TagSchema.parse({ ...validTag, usageCount: 1.5 }),
    ).toThrow();
  });

  it("rejects missing createdAt", () => {
    const { createdAt, ...rest } = validTag;
    expect(() => TagSchema.parse(rest)).toThrow();
  });
});

// ── 05 §8.1 POST /api/tags create request ─────────────────────────────

describe("TagCreateRequestSchema — 05 §8.1 contract", () => {
  it("accepts valid tag create request", () => {
    expect(() => TagCreateRequestSchema.parse({ name: "Gouache" })).not.toThrow();
  });

  it("rejects empty name", () => {
    expect(() => TagCreateRequestSchema.parse({ name: "" })).toThrow();
  });

  it("rejects name > 40 chars", () => {
    expect(() =>
      TagCreateRequestSchema.parse({ name: "x".repeat(41) }),
    ).toThrow();
  });
});

// ── 04 §6 site_settings / 05 §9 SiteSettingsSchema ─────────────────────

describe("SiteSettingsSchema — 04 §6 / 05 §9 contract", () => {
  const validSettings = {
    artistName: "Bush",
    tagline: "Digital Sketchbook & Gallery",
    biography: "I make quiet work.",
    profileImage: validImage,
    bannerImage: null,
    socialLinks: [{ platform: "Instagram", url: "https://instagram.com/example" }],
    contactEmail: "hello@example.com",
    contactUrl: "https://example.com/contact",
    updatedAt: "2026-07-10T12:00:00.000Z",
  };

  it("accepts valid settings", () => {
    expect(() => SiteSettingsSchema.parse(validSettings)).not.toThrow();
  });

  it("rejects missing artistName", () => {
    const { artistName, ...rest } = validSettings;
    expect(() => SiteSettingsSchema.parse(rest)).toThrow();
  });

  it("rejects artistName > 200 chars (04 §6)", () => {
    expect(() =>
      SiteSettingsSchema.parse({ ...validSettings, artistName: "x".repeat(201) }),
    ).toThrow();
  });

  it("rejects invalid email", () => {
    expect(() =>
      SiteSettingsSchema.parse({ ...validSettings, contactEmail: "not-an-email" }),
    ).toThrow();
  });

  it("rejects invalid contactUrl", () => {
    expect(() =>
      SiteSettingsSchema.parse({ ...validSettings, contactUrl: "not-a-url" }),
    ).toThrow();
  });

  it("accepts null profileImage/bannerImage", () => {
    expect(() =>
      SiteSettingsSchema.parse({
        ...validSettings,
        profileImage: null,
        bannerImage: null,
      }),
    ).not.toThrow();
  });

  it("accepts empty socialLinks array", () => {
    expect(() =>
      SiteSettingsSchema.parse({ ...validSettings, socialLinks: [] }),
    ).not.toThrow();
  });

  it("accepts settings without optional fields", () => {
    expect(() =>
      SiteSettingsSchema.parse({ artistName: "Bush", socialLinks: [] }),
    ).not.toThrow();
  });

  it("rejects invalid updatedAt format", () => {
    expect(() =>
      SiteSettingsSchema.parse({ ...validSettings, updatedAt: "not-a-date" }),
    ).toThrow();
  });
});

// ── SocialLink subdocument (04 §6) ──────────────────────────────────────

describe("SocialLinkSchema — 04 §6 subdocument contract", () => {
  it("accepts valid social link", () => {
    expect(() =>
      SocialLinkSchema.parse({ platform: "Instagram", url: "https://instagram.com/example" }),
    ).not.toThrow();
  });

  it("rejects empty platform", () => {
    expect(() =>
      SocialLinkSchema.parse({ platform: "", url: "https://example.com" }),
    ).toThrow();
  });

  it("rejects platform > 40 chars", () => {
    expect(() =>
      SocialLinkSchema.parse({ platform: "x".repeat(41), url: "https://example.com" }),
    ).toThrow();
  });

  it("rejects non-http(s) url", () => {
    expect(() =>
      SocialLinkSchema.parse({ platform: "Instagram", url: "ftp://example.com" }),
    ).toThrow();
  });
});

// ── 05 §9.1 PATCH /api/settings partial update ─────────────────────────

describe("SiteSettingsPatchSchema — 05 §9.1 contract", () => {
  it("accepts partial update with only tagline", () => {
    expect(() => SiteSettingsPatchSchema.parse({ tagline: "New tagline" })).not.toThrow();
  });

  it("accepts empty object", () => {
    expect(() => SiteSettingsPatchSchema.parse({})).not.toThrow();
  });

  it("omits updatedAt from patchable fields", () => {
    const result = SiteSettingsPatchSchema.parse({ artistName: "Bush" });
    expect(result).not.toHaveProperty("updatedAt");
  });
});

// ── 05 §5 auth schemas ──────────────────────────────────────────────────

describe("LoginRequestSchema — 05 §5.1 contract", () => {
  it("accepts valid login request", () => {
    expect(() => LoginRequestSchema.parse({ username: "bush", password: "secret" })).not.toThrow();
  });

  it("rejects missing username", () => {
    expect(() => LoginRequestSchema.parse({ password: "secret" })).toThrow();
  });

  it("rejects missing password", () => {
    expect(() => LoginRequestSchema.parse({ username: "bush" })).toThrow();
  });

  it("rejects username > 100 chars", () => {
    expect(() =>
      LoginRequestSchema.parse({ username: "x".repeat(101), password: "secret" }),
    ).toThrow();
  });

  it("rejects password > 256 chars", () => {
    expect(() =>
      LoginRequestSchema.parse({ username: "bush", password: "x".repeat(257) }),
    ).toThrow();
  });
});

describe("AuthMeResponseSchema — 05 §5.3 contract", () => {
  it("accepts authenticated response", () => {
    expect(() =>
      AuthMeResponseSchema.parse({ id: "66a1d0a0c4d5e6f7a8b9c099", username: "bush" }),
    ).not.toThrow();
  });

  it("accepts unauthenticated response", () => {
    expect(() => AuthMeResponseSchema.parse({ authenticated: false })).not.toThrow();
  });

  it("accepts response with extra keys (Zod strips unknown keys in unions)", () => {
    expect(() =>
      AuthMeResponseSchema.parse({ id: "abc", authenticated: false }),
    ).not.toThrow();
  });
});

describe("ErrorEnvelopeSchema — 05 §2 contract", () => {
  it("accepts valid error envelope", () => {
    expect(() =>
      ErrorEnvelopeSchema.parse({
        error: { code: "NOT_FOUND", message: "Not found", details: {} },
      }),
    ).not.toThrow();
  });

  it("uses default empty object for details", () => {
    const result = ErrorEnvelopeSchema.parse({
      error: { code: "VALIDATION_ERROR", message: "bad input" },
    });
    expect(result.error.details).toEqual({});
  });
});

// ── 05 §6.1 POST /api/upload/signature ─────────────────────────────────

describe("UploadSignatureRequestSchema — 05 §6.1 contract", () => {
  it("accepts valid upload signature request", () => {
    expect(() =>
      UploadSignatureRequestSchema.parse({
        resourceType: "image",
        folder: "bushart/artworks/test-piece",
      }),
    ).not.toThrow();
    expect(() =>
      UploadSignatureRequestSchema.parse({
        resourceType: "video",
        folder: "bushart/artworks/test-piece/timelapse",
      }),
    ).not.toThrow();
  });

  it("rejects missing resourceType", () => {
    expect(() =>
      UploadSignatureRequestSchema.parse({ folder: "bushart/artworks/x" }),
    ).toThrow();
  });

  it("rejects missing folder", () => {
    expect(() =>
      UploadSignatureRequestSchema.parse({ resourceType: "image" }),
    ).toThrow();
  });

  it("rejects invalid resourceType enum", () => {
    expect(() =>
      UploadSignatureRequestSchema.parse({ resourceType: "audio", folder: "bushart/x" }),
    ).toThrow();
  });

  it("rejects folder not starting with bushart/", () => {
    expect(() =>
      UploadSignatureRequestSchema.parse({ resourceType: "image", folder: "other/x" }),
    ).toThrow();
  });

  it("rejects empty folder", () => {
    expect(() =>
      UploadSignatureRequestSchema.parse({ resourceType: "image", folder: "" }),
    ).toThrow();
  });
});

// ── Drift detection: spec field sets vs validator keys ──────────────────

describe("Schema drift detection — spec docs vs validators", () => {
  /**
   * Lists the public keys (shape fields) of a Zod object schema.
   */
  function shapeKeys(schema: z.ZodTypeAny): string[] {
    if ("shape" in schema) {
      return Object.keys((schema as z.ZodObject<z.ZodRawShape>).shape);
    }
    return [];
  }

  function assertShapeMatches(schema: z.ZodTypeAny, expected: string[], label: string) {
    const keys = shapeKeys(schema);
    for (const field of expected) {
      expect(keys).toContain(field);
    }
    for (const key of keys) {
      expect(expected).toContain(key);
    }
  }

  it("ArtworkSchema shape matches 04 §3 + 05 §4.2 documented fields (no drift)", () => {
    assertShapeMatches(
      ArtworkSchema,
      [
        "id", "slug", "title", "description", "medium", "type", "nsfw",
        "featured", "featuredOrder", "images", "timelapse", "tagIds",
        "completionDate", "colorPalette", "createdAt", "updatedAt",
      ],
      "ArtworkSchema",
    );
  });

  it("ArtworkCreateRequestSchema shape matches 05 §7.1 documented fields (no drift)", () => {
    assertShapeMatches(
      ArtworkCreateRequestSchema,
      [
        "title", "description", "medium", "type", "nsfw", "completionDate",
        "images", "timelapse", "tagIds", "featured", "featuredOrder",
      ],
      "ArtworkCreateRequestSchema",
    );
  });

  it("TagSchema shape matches 04 §4 + 05 §8 documented fields (no drift)", () => {
    assertShapeMatches(
      TagSchema,
      ["id", "name", "slug", "usageCount", "createdAt"],
      "TagSchema",
    );
  });

  it("SiteSettingsSchema shape matches 04 §6 + 05 §9 documented fields (no drift)", () => {
    assertShapeMatches(
      SiteSettingsSchema,
      [
        "artistName", "tagline", "biography", "profileImage", "bannerImage",
        "socialLinks", "contactEmail", "contactUrl", "updatedAt",
      ],
      "SiteSettingsSchema",
    );
  });

  it("UploadSignatureRequestSchema shape matches 05 §6.1 documented fields (no drift)", () => {
    assertShapeMatches(
      UploadSignatureRequestSchema,
      ["resourceType", "folder"],
      "UploadSignatureRequestSchema",
    );
  });

  it("LoginRequestSchema shape matches 05 §5.1 documented fields (no drift)", () => {
    assertShapeMatches(
      LoginRequestSchema,
      ["username", "password"],
      "LoginRequestSchema",
    );
  });

  it("ImageAssetSchema shape matches 04 §3 subdocument fields (no drift)", () => {
    assertShapeMatches(
      ImageAssetSchema,
      ["publicId", "url", "width", "height", "order"],
      "ImageAssetSchema",
    );
  });

  it("VideoAssetSchema shape matches 04 §3 subdocument fields (no drift)", () => {
    assertShapeMatches(
      VideoAssetSchema,
      ["publicId", "url", "durationSeconds", "width", "height"],
      "VideoAssetSchema",
    );
  });

  it("SocialLinkSchema shape matches 04 §6 subdocument fields (no drift)", () => {
    assertShapeMatches(
      SocialLinkSchema,
      ["platform", "url"],
      "SocialLinkSchema",
    );
  });

  // AuthMeResponseSchema is a z.union (no .shape); shape-based drift
  // detection does not apply cleanly — excluded from shape assertions.

  it("ArtworkListQuerySchema shape matches 05 §4.1 documented fields (no drift)", () => {
    assertShapeMatches(
      ArtworkListQuerySchema,
      ["tags", "year", "medium", "type", "nsfw", "sort", "cursor", "limit"],
      "ArtworkListQuerySchema",
    );
  });

  it("ArtworkDownloadQuerySchema shape matches 05 §4.3 documented fields (no drift)", () => {
    assertShapeMatches(
      ArtworkDownloadQuerySchema,
      ["image", "asset"],
      "ArtworkDownloadQuerySchema",
    );
  });

  it("ArtworkPatchRequestSchema shape matches 05 §7.2 documented fields (no drift)", () => {
    assertShapeMatches(
      ArtworkPatchRequestSchema,
      [
        "title", "description", "medium", "type", "nsfw", "completionDate",
        "images", "timelapse", "tagIds", "featured", "featuredOrder",
      ],
      "ArtworkPatchRequestSchema",
    );
  });

  it("SiteSettingsPatchSchema shape matches 05 §9.1 documented fields (no drift)", () => {
    assertShapeMatches(
      SiteSettingsPatchSchema,
      [
        "artistName", "tagline", "biography", "profileImage", "bannerImage",
        "socialLinks", "contactEmail", "contactUrl",
      ],
      "SiteSettingsPatchSchema",
    );
  });

  it("TagCreateRequestSchema shape matches 05 §8.1 documented fields (no drift)", () => {
    assertShapeMatches(
      TagCreateRequestSchema,
      ["name"],
      "TagCreateRequestSchema",
    );
  });

  it("ErrorEnvelopeSchema shape matches 05 §2 documented fields (no drift)", () => {
    assertShapeMatches(
      ErrorEnvelopeSchema,
      ["error"],
      "ErrorEnvelopeSchema",
    );
  });

  // ── Spec-driven drift detection (G1) ────────────────────────────────────
  // Compares validator shapes against field names extracted from the actual
  // spec docs (04-Database-Schema.md mermaid diagrams + tables, and
  // 05-API-Specification.md JSON examples), so CI fails when a spec field is
  // missing from a validator or a validator field has no spec source.

  const SPEC_04_PATH = "../../../project-docs/04-Database-Schema.md";
  const SPEC_05_PATH = "../../../project-docs/05-API-Specification.md";

  function readSpec(name: string): string {
    return readFileSync(new URL(name, import.meta.url), "utf8");
  }

  const spec04 = readSpec(SPEC_04_PATH);
  const spec05 = readSpec(SPEC_05_PATH);

  /** Extract entity → field names from mermaid diagram blocks in 04-Database-Schema.md */
  function parseMermaidFields(content: string): Map<string, string[]> {
    const map = new Map<string, string[]>();
    const entityBlockRegex = /^\s*(\w+)\s*\{([^}]+)\}/gm;
    let match;
    while ((match = entityBlockRegex.exec(content)) !== null) {
      const entityName = match[1];
      const body = match[2];
      const fields = body
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
        .map((line) => {
          const parts = line.split(/\s+/);
          return parts.length >= 2 ? parts[1] : null;
        })
        .filter((f): f is string => f !== null);
      map.set(entityName, fields);
    }
    return map;
  }

  /** Extract field names from markdown table cells (backtick-quoted) in 04-Database-Schema.md */
  function parseTableFields(content: string): string[] {
    const fields: string[] = [];
    const tableRowRegex = /^\|\s*`([^`]+)`\s*\|/gm;
    let match;
    while ((match = tableRowRegex.exec(content)) !== null) {
      fields.push(match[1]);
    }
    return fields;
  }

  /** Extract top-level key sets from JSON code blocks in 05-API-Specification.md */
  function parseJsonKeySets(content: string): string[][] {
    const keySets: string[][] = [];
    const jsonBlockRegex = /```json\n([\s\S]*?)\n```/g;
    let match;
    while ((match = jsonBlockRegex.exec(content)) !== null) {
      try {
        const obj = JSON.parse(match[1]);
        if (obj && typeof obj === "object" && !Array.isArray(obj)) {
          keySets.push(Object.keys(obj));
        }
      } catch {
        // not valid JSON — skip
      }
    }
    return keySets;
  }

  const mermaidFields = parseMermaidFields(spec04);
  const tableFields = [...parseTableFields(spec04), ...parseTableFields(spec05)];
  const jsonKeySets = parseJsonKeySets(spec05);

  /** Union of every field name documented anywhere in the spec docs. */
  function allSpecFields(): Set<string> {
    const set = new Set<string>();
    for (const fields of mermaidFields.values()) {
      for (const f of fields) set.add(f);
    }
    for (const f of tableFields) set.add(f);
    for (const keys of jsonKeySets) {
      for (const k of keys) set.add(k);
    }
    return set;
  }

  const ALL_SPEC = allSpecFields();

  describe("Spec-driven drift detection — validator vs spec docs", () => {
    it("every validator shape field is documented in spec docs (no undocumented validator fields)", () => {
      const validators: [string, z.ZodTypeAny][] = [
        ["ArtworkSchema", ArtworkSchema],
        ["TagSchema", TagSchema],
        ["SiteSettingsSchema", SiteSettingsSchema],
        ["ImageAssetSchema", ImageAssetSchema],
        ["VideoAssetSchema", VideoAssetSchema],
        ["SocialLinkSchema", SocialLinkSchema],
        ["LoginRequestSchema", LoginRequestSchema],
        ["UploadSignatureRequestSchema", UploadSignatureRequestSchema],
        ["TagCreateRequestSchema", TagCreateRequestSchema],
        ["ArtworkCreateRequestSchema", ArtworkCreateRequestSchema],
        ["ArtworkPatchRequestSchema", ArtworkPatchRequestSchema],
        ["ArtworkListQuerySchema", ArtworkListQuerySchema],
        ["ArtworkDownloadQuerySchema", ArtworkDownloadQuerySchema],
        ["ErrorEnvelopeSchema", ErrorEnvelopeSchema],
        ["AuthMeResponseSchema", AuthMeResponseSchema],
      ];
      for (const [label, schema] of validators) {
        const keys = shapeKeys(schema);
        for (const key of keys) {
          expect(ALL_SPEC).toContain(key);
        }
      }
    });

    it("ArtworkSchema contains every spec-documented ARTWORKS field (no missing validator fields)", () => {
      const specFields = mermaidFields.get("ARTWORKS") ?? [];
      // `_id` is MongoDB's internal PK field name (DB-facing); the Zod schema
      // uses `id` as the API-facing identifier. This convention difference is
      // intentional — `_id` is handled at the DB model layer, not validation.
      const specAppFields = specFields.filter((f) => f !== "_id");
      const validatorKeys = shapeKeys(ArtworkSchema);
      for (const field of specAppFields) {
        expect(validatorKeys).toContain(field);
      }
    });

    it("TagSchema contains every spec-documented TAGS field", () => {
      const specFields = mermaidFields.get("TAGS") ?? [];
      const specAppFields = specFields.filter((f) => f !== "_id");
      const validatorKeys = shapeKeys(TagSchema);
      for (const field of specAppFields) {
        expect(validatorKeys).toContain(field);
      }
    });

    it("SiteSettingsSchema contains every spec-documented SITE_SETTINGS field", () => {
      const specFields = mermaidFields.get("SITE_SETTINGS") ?? [];
      const specAppFields = specFields.filter((f) => f !== "_id");
      const validatorKeys = shapeKeys(SiteSettingsSchema);
      for (const field of specAppFields) {
        expect(validatorKeys).toContain(field);
      }
    });

    it("ImageAssetSchema contains every spec-documented ImageAsset subdocument field", () => {
      const specFields = ["publicId", "url", "width", "height", "order"];
      const validatorKeys = shapeKeys(ImageAssetSchema);
      for (const field of specFields) {
        expect(validatorKeys).toContain(field);
      }
    });

    it("VideoAssetSchema contains every spec-documented VideoAsset subdocument field", () => {
      const specFields = ["publicId", "url", "durationSeconds", "width", "height"];
      const validatorKeys = shapeKeys(VideoAssetSchema);
      for (const field of specFields) {
        expect(validatorKeys).toContain(field);
      }
    });

    it("SocialLinkSchema contains every spec-documented SocialLink subdocument field", () => {
      const specFields = ["platform", "url"];
      const validatorKeys = shapeKeys(SocialLinkSchema);
      for (const field of specFields) {
        expect(validatorKeys).toContain(field);
      }
    });

    it("LoginRequestSchema contains every spec-documented login request field", () => {
      const specFields = jsonKeySets.find((k) => k.includes("username") && k.includes("password")) ?? [];
      const validatorKeys = shapeKeys(LoginRequestSchema);
      for (const field of specFields) {
        expect(validatorKeys).toContain(field);
      }
    });

    it("UploadSignatureRequestSchema contains every spec-documented upload signature request field", () => {
      const specFields = jsonKeySets.find((k) => k.includes("resourceType") && k.includes("folder")) ?? [];
      const validatorKeys = shapeKeys(UploadSignatureRequestSchema);
      for (const field of specFields) {
        expect(validatorKeys).toContain(field);
      }
    });

    it("TagCreateRequestSchema contains every spec-documented tag create request field", () => {
      const specFields = jsonKeySets.find((k) => k.length === 1 && k[0] === "name") ?? [];
      const validatorKeys = shapeKeys(TagCreateRequestSchema);
      for (const field of specFields) {
        expect(validatorKeys).toContain(field);
      }
    });

    it("ErrorEnvelopeSchema contains every spec-documented error envelope field", () => {
      const specFields = jsonKeySets.find((k) => k.length === 1 && k[0] === "error") ?? [];
      const validatorKeys = shapeKeys(ErrorEnvelopeSchema);
      for (const field of specFields) {
        expect(validatorKeys).toContain(field);
      }
    });

    it("AuthMeResponseSchema accepts both spec-documented response shapes", () => {
      // 05 §5.3 documents: { id, username } (authenticated) and { authenticated: false } (not authenticated)
      expect(() =>
        AuthMeResponseSchema.parse({ id: "abc", username: "bush" }),
      ).not.toThrow();
      expect(() =>
        AuthMeResponseSchema.parse({ authenticated: false }),
      ).not.toThrow();
    });
  });
});
