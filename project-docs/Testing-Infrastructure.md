# Testing Infrastructure

> **High-level map of BushArt's automated testing.** Philosophy and risk-weighting rules live in `09-Coding-Standards.md` §13 — this document describes *what runs, where, and how*.

---

## 1. Purpose & Scope

BushArt uses a **risk-weighted testing pyramid**: heavy automation on business logic and write paths, lighter coverage on presentational UI, and targeted end-to-end flows for behaviors that would be embarrassing or damaging to break silently.

This document is the operational companion to `09-Coding-Standards.md` §13. If the two ever diverge on philosophy, §13 wins; if they diverge on tooling layout or CI behavior, this document should be updated to match reality.

---

## 2. Testing Pyramid

```mermaid
flowchart TB
  subgraph e2e [E2E — Playwright]
    e2eDesc["Proves full user journeys in a real browser + dev server"]
  end

  subgraph integration [Integration — Vitest]
    intDesc["Route handlers with mocked models; DB index tests against real MongoDB"]
  end

  subgraph unit [Unit — Vitest]
    unitDesc["Pure lib/ logic, validation, response mappers, Cloudinary helpers"]
  end

  subgraph component [Component — Vitest jsdom]
    compDesc["Critical interactive UI: filters, modal, NSFW toggle, hooks"]
  end

  unit --> integration
  integration --> component
  component --> e2e
```

| Layer | Proves | Does not prove |
|---|---|---|
| **Unit** (`tests/lib/`) | Correctness of isolated functions — auth, validation, slug generation, API response shaping | MongoDB persistence, HTTP wiring, browser behavior |
| **Model unit** (`tests/db/models/`) | Document mapping and query logic with a mocked driver | Real index behavior or Atlas connectivity |
| **Route integration** (`tests/api/`) | Handler auth, validation, status codes, error envelopes via mocked `lib/` calls; real-DB round-trips on `bushart-test` | End-to-end DB round-trips on real MongoDB |
| **DB integration** (`tests/db-setup.test.ts`) | Index creation matches `04-Database-Schema.md` | Application logic |
| **Component / hook** (`tests/components/`, `tests/hooks/`) | Interactive UI behavior in jsdom | Layout fidelity, cross-browser quirks |
| **E2E** (`tests/e2e/`) | Full stack incl. admin login + upload flows (auth, CMS write) | Remaining admin CMS flows (Phase 7+) |

---

## 3. Tooling

| Tool | Role | Config |
|---|---|---|
| **Vitest 3** | Unit, integration, component, hook tests | `vitest.config.mts` |
| **@vitest/coverage-v8** | Coverage gate on required paths | Thresholds in `vitest.config.mts` |
| **Playwright** | Headless browser E2E | `playwright.config.ts` |
| **Testing Library** | Component/hook rendering and interaction | `tests/setup.ts` |
| **jsdom** | Browser-like environment for `*.test.tsx` | Vitest `component` project |
| **@axe-core/playwright** | Automated accessibility checks in the E2E suite | `tests/e2e/accessibility.spec.ts` |
| **Test-count guard** | Prevents regressions in test files, passed/skipped/failed counts, and CI report validity | `scripts/check-test-counts.mjs` |

Vitest runs three projects:

- **`unit`** — Node environment, `tests/**/*.test.ts`, excluding `tests/api/**` and `tests/db-setup.test.ts`
- **`integration`** — Node environment, `tests/api/**/*.test.ts` and `tests/db-setup.test.ts`; file
  parallelism is disabled at the **root** config (`fileParallelism: false`), which applies to all projects
- **`component`** — jsdom environment, `tests/**/*.test.tsx`

The root config disables file parallelism (`fileParallelism: false`) because the `integration` project
runs one file at a time: every file in it shares the same database and clears collections in
`beforeEach`; parallel files would delete each other's seeded documents and collide on unique indexes.
Vitest only honours `fileParallelism`/`maxWorkers` at the root config level, not per project, so the
setting cannot be scoped to `integration` alone.

---

## 4. Directory Layout

```text
tests/
├── setup.ts                 # Global mocks (server-only, matchMedia, IntersectionObserver)
├── helpers/                 # Shared fixtures and request builders
│   ├── fixtures/artwork.ts
│   ├── request.ts
│   └── index.ts
├── lib/                       # Unit tests mirroring src/lib/
│   ├── auth/
│   ├── api/
│   ├── cloudinary/
│   ├── db/
│   ├── utils/
│   └── validation/
├── db/                        # Model unit tests + db-setup integration
├── api/                       # Route handler tests (real MongoDB, Phase 9 TODO-036)
├── components/                # jsdom component tests
├── hooks/                     # jsdom hook tests
├── msw/                       # Shared MSW server, handlers, and jsdom lifecycle
└── e2e/                       # Playwright specs (separate tsconfig)
    ├── fixtures.ts
    ├── global-setup.ts
    ├── accessibility.spec.ts
    ├── artwork-modal.spec.ts
    └── gallery-browse.spec.ts
```

Authoritative repo layout: `08-Project-Structure.md`.

---

## 5. Commands

| Command | What it runs |
|---|---|
| `npm test` | Full Vitest suite (unit + integration + component). Loads `.env.local` itself and forces the database to `bushart-test` (never the app database); an unreachable DB fails in ~5s with an actionable error |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:coverage` | Vitest with coverage gate on required paths |
| `npm run test:e2e` | Playwright E2E (starts dev server automatically) |
| `npm run test:e2e:install` | Install Chromium browser once |
| `npm run test:all` | Staged local gate runner: lint+typecheck → unit → component → integration (`bushart-test`) → coverage → build → seed + E2E (`bushart-e2e`) → count guard. `--from=<n>`, `--only=<n>`, `--skip=<n,n>` resume or skip stages; `--timeout=<ms>` raises the per-stage limit for build/E2E |

**Local E2E:** set `MONGODB_URI` for direct-URL tests; otherwise intercept-path tests still run with mocked APIs. See `tests/e2e/README.md`.

`test:all` rewrites `MONGODB_URI` per stage (`bushart-test` for integration/coverage, `bushart-e2e` for the E2E stage), so a local `.env.local` pointed at the application database can never be seeded or wiped by a test run.

Vitest applies the same protection on its own: `vitest.config.mts` calls the shared `loadEnvLocal()` and forces any database segment that does not end in `-test` to `bushart-test` before workers start, so plain `npm test` needs no manual `MONGODB_URI` export. The root config also sets `hookTimeout: 30_000` (Atlas round-trips can exceed Vitest's 10s default) and `tests/helpers/test-db.ts` gives the driver a 5s server-selection budget so a dead endpoint reports its real cause instead of a hook timeout.

---

## 6. CI Pipeline

```mermaid
flowchart LR
  subgraph testJob [Job: test]
    dbSetup[db:setup]
    lint[lint]
    cov[test:coverage]
    build[npm run build]
    dbSetup --> lint --> cov --> build
  end

  subgraph e2eJob [Job: e2e]
    seed[seed-e2e.ts]
    pw[test:e2e]
    seed --> pw
  end

  testJob --> e2eJob
```

Both jobs use a **MongoDB 7 service container**. The `test` job runs index integration tests and enforces the coverage gate via a single `npm run test:coverage` invocation; the `e2e` job seeds minimal artwork data then runs Playwright headlessly.

The test job writes a machine-readable Vitest report and uploads it as an artifact. The E2E job writes a machine-readable Playwright report, downloads the Vitest report, and runs `npm run test:counts` against both reports. The count guard enforces the baseline in `scripts/test-count-baseline.json`, including minimum passed tests and zero-failure/skip ceilings. Accessibility checks live in `tests/e2e/accessibility.spec.ts` and cover critical Axe violations, contrast, reduced motion, keyboard flows, fullscreen announcements, and security headers.

Workflow: `.github/workflows/ci.yml`.

---

## 7. Coverage Policy

Per `09-Coding-Standards.md` §13, the following paths **MUST** maintain passing coverage thresholds enforced in CI:

| Path | Why |
|---|---|
| `src/lib/auth/**` | Auth bypass or lockout bugs are high-impact |
| `src/lib/db/models/artwork.ts` | Write paths affect data integrity |
| `src/app/api/artworks/**` | Public read + admin write HTTP surface |

Thresholds (per included glob): **85%** lines/statements/functions, **80%** branches. Each glob (`src/lib/auth/**`, `src/lib/db/models/artwork.ts`, `src/app/api/artworks/**`) is enforced independently — one area cannot compensate for another.

Run locally: `npm run test:coverage`.

---

## 8. Mocking Strategy

| Context | Approach |
|---|---|
| Route handler tests | `vi.mock()` on `@/lib/db/models/*`, `@/lib/auth/guard`, Cloudinary modules |
| Component tests | Mock `next/navigation`; inline factories or `tests/helpers/` fixtures |
| Component/hook tests | Shared MSW server (`tests/msw/`) serves `/api/**` sequences; per-test `server.use(...)` overrides; unhandled `/api/**` requests are a hard error, non-API requests pass through |
| E2E intercept paths | `mockGalleryApis()` in `tests/e2e/fixtures.ts` — Playwright route interception |
| E2E direct URLs | Real MongoDB via `scripts/seed-e2e.ts` (CI + local with `MONGODB_URI`) |
| DB index tests | Real MongoDB — no mocks |

**Scope:** `tests/msw/setup.ts` runs for every file in the Vitest `component` project (all `tests/**/*.test.tsx`). It starts the shared server, resets handlers after each test, and wraps `globalThis.fetch` to resolve relative `/api/**` URLs and bridge `AbortSignal`. Any new component/hook test that fetches must add a shared/per-test MSW handler or stub `globalThis.fetch` itself; an unhandled `/api/**` request fails the test by design (non-API requests pass through).

Shared helpers in `tests/helpers/` reduce duplication across API tests. Prefer importing helpers over copy-pasting fixture objects.

---

## 9. Known Gaps & Owning TODOs

| Gap | Owner |
|---|---|
| Real-DB route integration (all 15 endpoints) | [Resolved] — routes now run against the real DB in CI |
| Login + upload E2E flows | [Resolved] — admin-login + admin-upload specs added |
| MSW layer for multi-request hook tests | [Resolved] — shared `tests/msw/` layer; `useArtworks` converted as the reference |
| Schema contract tests (Zod vs `04`/`05`) | TODO-042 |
| Visual regression baseline | TODO-043 |
| Post-deploy smoke automation | TODO-044 |
| Lighthouse CI performance budget | TODO-045 |
| Parallel E2E workers + flake policy | TODO-046 |
| Admin CMS component tests | TODO-023–028 (per feature) |
| Phase 11 advanced automation (MSW, schema contracts, visual regression, smoke, Lighthouse, parallel E2E) | TODO-041–046 |

---

## 10. Adding Tests for New Work

When picking up a TODO item or new feature:

1. **Check `09-Coding-Standards.md` §13** — does this layer warrant tests at all?
2. **Match an existing sibling** — copy the pattern from the nearest test file in `tests/lib/`, `tests/api/`, or `tests/components/`.
3. **Use helpers** — if you need artwork fixtures or JSON requests, import from `tests/helpers/`.
4. **Route handlers** — mock model layer unless the work is explicitly TODO-036 real-DB integration.
5. **User-facing flows** — add or extend a Playwright spec under `tests/e2e/` when the flow is listed in `07-User-Flows.md` and would be damaging to break silently.
6. **Touching auth or artwork writes** — confirm `npm run test:coverage` still passes before marking work done.
7. **Component/hook tests** — serve `/api/**` via `tests/msw/` handlers or a per-test `server.use(...)`; unhandled `/api/**` requests fail the test by design.

---

*For agent onboarding, see also `AGENT.md`. For the active build queue, see `TODO.md`.*
