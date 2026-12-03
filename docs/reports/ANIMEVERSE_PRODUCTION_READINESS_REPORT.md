# AnimeVerse — Production Readiness Audit & Engineering Hardening Report

**Date:** 2026-12-02  
**Branch:** `master`  
**Stack:** Next.js `16.4.6` (App Router / Turbopack), React `19.2.8`, TypeScript `5`, Tailwind CSS `4`, Firebase `12.18.0`, Firebase Admin `14.5.0`, HLS.js `1.7.1`, Anime.js `4.5.0`  

---

## A. Executive Summary

AnimeVerse is a feature-complete Next.js 16 App Router anime discovery, tracking, and playback application preserving **The Classic Anime Editorial Archive** design system. Following the repository-wide audit, **P1/P2 fixes** were implemented across security, routing, discovery, detail, and playback layers, and verified against a clean production build (`npx tsc --noEmit`, `npm run lint`, `npm run build`) and isolated Chrome CDP runtime testing across desktop, tablet, and mobile viewports.

**Verdict:** **Conditionally Production Ready** (see Section L for justification and remaining pre-launch gates).

---

## B. Architecture Findings

### Strengths
- **Server-Side Secret Isolation:** Firebase Admin SDK (`user_secrets/{uid}`, `oauth_states/{stateId}`) is locked down in `firestore.rules` (`allow read, write: if false`). AniList OAuth tokens are encrypted at rest with AES-256-GCM (`app/lib/server/crypto.ts`).
- **Protected API AuthZ:** All privileged API routes (`/api/auth/anilist/*`, `/api/anilist/sync`, `/api/profile/upload`) verify Firebase ID tokens via `adminAuth.verifyIdToken()`.
- **Exact-Origin Playback Messaging:** `PlaybackSurface.tsx` enforces strict `event.origin` and `event.source === iframeRef.current?.contentWindow` checks with an explicit provider event allowlist for MegaPlay and VidRift.
- **Detail & Browse State Architecture:** Phase 5 (Detail Hero, Overview/Franchise, Sticky Tab Navigation) and Phase 6B (Browse LRU cache, pagination accuracy, adult-mode isolation, mobile filter sheet) are cohesive and cleanly scoped.

### Weaknesses / Technical Debt
- **Client-Rendered Discovery Entry (`/anime`, `/browse`, `/genre/[genre]`):** Heavy reliance on client-side data fetching increases initial skeleton duration compared to Server Component streaming.
- **Legacy YouTube Hover Pipeline:** While detail-page trailers (`app/lib/trailers.ts`, `AnimeTrailerShowcase.tsx`) strictly enforce a YouTube-free Vimeo/direct-media policy, `/api/anime/trailer` and `AnimeCardHoverPreview.tsx` still invoke a legacy YouTube resolution path (`app/lib/youtubeIframeApi.ts`).
- **Unused Exports / Props:** Several dead helper exports in `app/lib/playbackPreferences.ts`, unused props (`tmdbId`, `autoSkipIntro`, `autoSkipOutro` in `PlaybackSurface.tsx`/`VideoPlayer.tsx`, `hasPrev`/`hasNext`/`isMovie` in `WatchControlsBar.tsx`), and an unlinked `/explore` stub page remain.

---

## C. Issues Found (Prioritized)

### P0 — Critical
- None found in the current working tree.

### P1 — High Severity
1. **Unsanitized `dangerouslySetInnerHTML` on AniList Synopsis** (`app/components/anime-detail/AnimeDetailOverviewTab.tsx`)
   - *Root Cause:* `splitSynopsisParagraphs` passed raw AniList HTML directly to `dangerouslySetInnerHTML`.
   - *Impact:* Potential XSS if upstream description HTML contains malicious tags/attributes.
   - *Status:* **Fixed** (`sanitizeSynopsisHtml` allowlists only `<i>`, `<b>`, `<em>`, `<strong>`, `<br>` and strips all attributes/scripts/styles).
2. **Broken Genre Links on Anime Detail Hero** (`app/components/anime-detail/AnimeDetailHero.tsx:431`)
   - *Root Cause:* Genre chips linked to `/search?genre=...`, while `app/search/page.tsx` ignores `?genre=`.
   - *Status:* **Fixed** (now links to `/genre/${encodeURIComponent(genre)}`).
3. **Unmemoized `selectedGenres` Causing Redundant Browse Refetches** (`app/browse/page.tsx:104`)
   - *Root Cause:* `selectedGenresFromParams(searchParams)` returned a new array every render, re-triggering and aborting fetches on keystrokes/dropdowns/countdown ticks.
   - *Status:* **Fixed** (`useMemo` keyed on `genresQuery` and `legacyGenreQuery`).
4. **Missing `<Suspense>` Around `useSearchParams()` in `/genre/[genre]`** (`app/genre/[genre]/page.tsx`)
   - *Status:* **Fixed** (wrapped `GenrePageContent` in `<Suspense>`).
5. **Infinite Skeleton Fallback in `AnimeHero` When All Logos Missing/Fail** (`app/components/AnimeHero.tsx`)
   - *Status:* **Fixed** (falls back to `candidatePool` items when `eligibleAnime` is empty, and respects `prefers-reduced-motion` on the 8s autoplay interval).
6. **Blank Panel on `/anime/[id]#characters` When Cast & Staff Are Empty** (`app/anime/[id]/page.tsx`)
   - *Status:* **Fixed** (falls back to `"overview"` when `!hasCharactersOrStaff`).
7. **Watch Provider Failover Skipped Secondary Provider on Initial Network/JSON Failure** (`app/hooks/useWatchSources.ts`)
   - *Root Cause:* `orderedIds` fell back to `providerList` (`[]` on initial mount) when `fetch` or `response.json()` threw before `data` was set.
   - *Status:* **Fixed** (falls back to `["megaplay", "vidrift"]`, adds `AbortController`, and guards `paramsValid` before `router.replace`).
8. **Auto Play Next Double-Navigation & Keyboard/Error Wake Desync** (`app/components/AnimeVerseVideoPlayer.tsx`, `app/components/VideoPlayer.tsx`, `app/components/PlaybackSurface.tsx`)
   - *Status:* **Fixed** (`onEnded` no longer calls `onNextEpisode()` when `onPlaybackEnded` is provided; added `onPlaybackError` propagation, `actions.wakeControls()` on keyboard shortcuts, `trackedAutoAdvance` sync, and iframe focus-blur wake).
9. **Legacy YouTube Hover Trailer Pipeline** (`app/api/anime/trailer/route.ts`, `app/lib/tmdb.ts`, `app/lib/youtubeIframeApi.ts`, `app/components/AnimeCardHoverPreview.tsx`)
   - *Status:* **Open (Documented)** — Left intact to preserve hover-preview card behavior; detail-page trailers remain strictly YouTube-free.

### P2 — Medium Severity
10. **Missing Rate Limiting on `sync_library` in `/api/anilist/sync`** — **Fixed** (added 10s per-user Firestore transaction cooldown).
11. **MIME-Only Upload Validation in `/api/profile/upload`** — **Fixed** (added JPEG/PNG/WebP magic-byte verification).
12. **Unvalidated OAuth `redirectUri` & Profile `siteUrl`** (`app/api/auth/anilist/authorize/route.ts`, `app/profile/anilist/page.tsx`) — **Fixed** (`redirectUri` restricted to same-origin `/profile` or `/profile/anilist`; `siteUrl` requires `https://`).
13. **Raw `error.message` Leakage in `/api/anime/watch` 500 Response** — **Fixed** (returns generic `"Failed to resolve anime source"`). *(Other routes in `app/api/` still log/return raw error messages in 500s — documented in Section K.)*
14. **Unbounded In-Memory `trailerCache` in `app/lib/trailers.ts`** — **Fixed** (capped at 500 entries). *(Caches in `app/lib/tmdb.ts` remain unbounded — documented in Section K.)*
15. **Missing Timeout on `resolveIdMal()` in MegaPlay Provider** (`app/lib/providers/megaplay.ts`) — **Fixed** (`AbortSignal.timeout(8000)`).
16. **Uncleaned `setTimeout` in `VideoPlayer` `HEAD` Probe & `transientFullscreen` Reset** (`app/components/VideoPlayer.tsx`, `app/anime/[id]/watch/page.tsx`) — **Fixed**.
17. **Genre Page `AbortController`, `hasNextPage`, & Reduced-Motion Scroll** (`app/genre/[genre]/page.tsx`) — **Fixed**.
18. **`/api/anime/browse` `NaN` Guard on `page`/`perPage`** (`app/api/anime/browse/route.ts`) — **Fixed**.

### P3 — Low Severity
- Nested interactive `<Link>` inside `role="link"` `<article>` in `AnimeCard.tsx`.
- `AnimeHero` drag snap reading `dragUnits` state instead of ref.
- `AnimeCard` `setCardElement` state causing extra mount re-render across homepage grids.
- Unlinked `/explore` stub route and duplicate `/library` vs `/profile/my-list` routes.
- Dead exports/props in `playbackPreferences.ts`, `PlaybackSurface.tsx`, `WatchControlsBar.tsx`, and `Provider.getEpisodes()`.

---

## D. Changes Implemented

| File | Summary of Change |
| :--- | :--- |
| [AnimeDetailOverviewTab.tsx](file:///c:/Users/Abhay/animeverse/app/components/anime-detail/AnimeDetailOverviewTab.tsx) | Added `sanitizeSynopsisHtml` tag/attribute allowlist before `dangerouslySetInnerHTML`. |
| [AnimeDetailHero.tsx](file:///c:/Users/Abhay/animeverse/app/components/anime-detail/AnimeDetailHero.tsx) | Fixed genre chip links from `/search?genre=...` to `/genre/[genre]`. |
| [app/anime/[id]/page.tsx](file:///c:/Users/Abhay/animeverse/app/anime/%5Bid%5D/page.tsx) | Added `#characters` deep-link fallback when cast & staff are empty. |
| [AnimeHero.tsx](file:///c:/Users/Abhay/animeverse/app/components/AnimeHero.tsx) | Added `prefers-reduced-motion` guard for autoplay and non-logo hero fallback. |
| [app/browse/page.tsx](file:///c:/Users/Abhay/animeverse/app/browse/page.tsx) | Memoized `selectedGenres` to prevent redundant fetch/abort loops. |
| [app/api/anime/browse/route.ts](file:///c:/Users/Abhay/animeverse/app/api/anime/browse/route.ts) | Guarded `page` and `perPage` parsing against `NaN`. |
| [app/genre/[genre]/page.tsx](file:///c:/Users/Abhay/animeverse/app/genre/%5Bgenre%5D/page.tsx) | Wrapped in `<Suspense>`, added `AbortController`, used `pagination.hasNextPage`, respected reduced-motion scroll. |
| [useWatchSources.ts](file:///c:/Users/Abhay/animeverse/app/hooks/useWatchSources.ts) | Added `AbortController`, guarded `paramsValid`, and ensured `["megaplay", "vidrift"]` failover fallback. |
| [app/anime/[id]/watch/page.tsx](file:///c:/Users/Abhay/animeverse/app/anime/%5Bid%5D/watch/page.tsx) | Propagated `autoadvance=1` / `autoAdvance` state and cleared `transientFullscreen` via `onFullscreenRestored`. |
| [VideoPlayer.tsx](file:///c:/Users/Abhay/animeverse/app/components/VideoPlayer.tsx) | Implemented Auto Play Next quiet cursor/overlay hiding, `HEAD` timer cleanup, iframe blur wake, and `onPlaybackError` wake. |
| [PlaybackSurface.tsx](file:///c:/Users/Abhay/animeverse/app/components/PlaybackSurface.tsx) | Forwarded `autoAdvance` and `onPlaybackError`; applied `cursor: none` to iframe element during auto-advance. |
| [AnimeVerseVideoPlayer.tsx](file:///c:/Users/Abhay/animeverse/app/components/AnimeVerseVideoPlayer.tsx) | Fixed `onEnded` double-advance, synced `showControls`/`cursor-none` on `autoAdvance`, woke controls on shortcuts and errors. |
| [app/api/anilist/sync/route.ts](file:///c:/Users/Abhay/animeverse/app/api/anilist/sync/route.ts) | Added 10s Firestore transaction cooldown on `sync_library`. |
| [app/api/profile/upload/route.ts](file:///c:/Users/Abhay/animeverse/app/api/profile/upload/route.ts) | Added JPEG/PNG/WebP magic-byte signature validation. |
| [app/api/auth/anilist/authorize/route.ts](file:///c:/Users/Abhay/animeverse/app/api/auth/anilist/authorize/route.ts) | Restricted `redirectUri` to same-origin `/profile` and `/profile/anilist`. |
| [app/profile/anilist/page.tsx](file:///c:/Users/Abhay/animeverse/app/profile/anilist/page.tsx) | Restricted `siteUrl` anchor to `https://` URLs. |
| [app/api/anime/watch/route.ts](file:///c:/Users/Abhay/animeverse/app/api/anime/watch/route.ts) | Removed raw `error.message` from HTTP 500 JSON response. |
| [app/lib/providers/megaplay.ts](file:///c:/Users/Abhay/animeverse/app/lib/providers/megaplay.ts) | Added `AbortSignal.timeout(8000)` to `resolveIdMal`. |
| [app/lib/trailers.ts](file:///c:/Users/Abhay/animeverse/app/lib/trailers.ts) | Bounded `trailerCache` to 500 entries. |

---

## E. Security Findings & Dependency Audit

### `npm audit` Summary
- **Total:** 24 vulnerabilities (2 Critical, 9 High, 12 Moderate, 1 Low) across 638 dependencies (159 prod, 365 dev).
- **Critical (2):**
  - `websocket-driver` (transitive via `firebase` / `@firebase/*` / `faye-websocket`) — DoS via malformed headers/frames; fix requires major/upstream update.
  - `cross-spawn` (dev/build toolchain transitive) — Windows batch-file command injection; not reachable in Next.js production request paths.
- **High (9):**
  - `@grpc/grpc-js` / `@firebase/firestore` / `firebase` (prod/transitive; `npm audit` suggests downgrading `firebase` to `9.14.0` — **do not run `npm audit fix --force`**).
  - `brace-expansion`, `js-yaml`, `re2js`, `source-map-js`, `zod` (mostly build/lint/Admin SDK transitive dependencies).
- **Moderate / Low (13):** `@typescript-eslint/*`, `typescript-eslint`, `minimatch`, `glob`, `rimraf`, `gaxios`, `gcp-metadata`, `google-gax`, `fast-xml-parser`.
- **Recommendation:** Do not force-downgrade Firebase. Plan a controlled dependency refresh (`firebase`, `eslint-config-next`) in a dedicated maintenance PR.

### Credential & Secret Hygiene
- Zero hardcoded secrets found in `app/`. All credentials are read from `process.env`.
- If any credentials were ever exposed in prior chat sessions or `.env.local` shares, rotate: Firebase Admin service account private key, `ANILIST_CLIENT_SECRET`, `TOKEN_ENCRYPTION_KEY`, `CLOUDINARY_API_SECRET`, and `TMDB_API_TOKEN` via their respective consoles without committing `.env*` files.

---

## F. Performance Findings
- Eliminated redundant `/browse` API refetches and aborts per keystroke/state tick by memoizing `selectedGenres`.
- Added `AbortController` cancellation to `/genre/[genre]` and `useWatchSources` to prevent stale in-flight requests.
- Bounded `trailerCache` in `app/lib/trailers.ts` to 500 entries.
- **Remaining:** `app/lib/tmdb.ts` module-level caches (`artworkCache`, `trailerCache`, `episodeImageCache`) remain unbounded; `AnimeCard` triggers an extra mount re-render via `setCardElement`.

---

## G. Accessibility Findings
- Verified `hasH1: true`, `horizontalOverflow: false`, and `brokenImgCount: 0` across all tested routes and viewports.
- Added `prefers-reduced-motion` support to `AnimeHero` autoplay and `/genre/[genre]` page scroll.
- Fixed `#characters` deep-link fallback and `AnimeDetailHero` genre navigation.
- **Remaining (P3):** Nested `<Link>` inside `role="link"` `<article>` in `AnimeCard.tsx`.

---

## H. Browser Testing (Isolated Chrome 158 CDP, Production Build)

### Journey A — Discovery (`/anime`, `/browse`, `/genre/Action`)
- **Status:** **Successfully Verified**
- Tested at `1440×900`, `1280×800`, `768×1024`, `390×844`, and `360×800`.
- `horizontalOverflow: false` and `brokenImgCount: 0` at every viewport (149 images on `/anime`, 30 on `/browse`, 24 on `/genre/Action`).

### Journey B — Anime Detail (`/anime/16498`)
- **Status:** **Successfully Verified**
- Genre chips link to `/genre/Action`, `/genre/Drama`, `/genre/Fantasy`, `/genre/Mystery`.
- All 5 tabs (`Overview`, `Episodes`, `Characters & Staff`, `Archive`, `Related Anime`) switch cleanly and update `aria-selected` and URL hash.
- Sticky navigation (`position: sticky; top: 60px`) remained pinned at `60px` after scrolling `900px`.

### Journey C — Playback (`/anime/16498/watch`)
- **Status:** **Partially Verified (Native `<video>` & Host UI Verified; OS Fullscreen & Live 3rd-Party Video Stream Not Fully Testable in Headless)**
- **Native `<video>` (via local Range-enabled MP4):** Verified Episode 1 → `onEnded` → Episode 2 (`?episode=2&...&autoplay=1&autoadvance=1`), `cursor: none`, hidden `SUB` badge, hidden Settings/scrim/bottom controls, restoration on mousemove/click/keydown/touch/pause/error, disabled Auto Play Next, manual Episode 3 clearing `autoadvance=1`, and cross-anime isolation (`/anime/21/watch`).
- **MegaPlay & VidRift:** Verified host-owned `cursor: none` and hidden host badge/top-actions on `autoadvance=1`. Cross-origin iframe internals and live third-party stream playback inside headless Chrome are external to host control.
- **Fullscreen:** Headless Chrome reported `isFullscreen: false` on user gesture (`Fullscreen API` did not enter OS fullscreen in `--headless=new`); manual desktop browser testing is recommended to confirm OS fullscreen persistence across episode transitions.

### Journey D — User Account (Sign In → Library → Profile → Sign Out)
- **Status:** **Not Testable** (no isolated Firebase test account credentials or live AniList OAuth callback session available during automated run).

### Journey E — Responsive
- **Status:** **Successfully Verified** across `1440×900`, `1280×800`, `768×1024`, `390×844`, and `360×800` with zero console errors (`consoleErrors: []`) and zero uncaught page errors (`pageErrors: []`).

---

## I. Build & Static Check Results
- `npx tsc --noEmit`: **Passed** (exit code `0`)
- `npm run lint`: **Passed** (exit code `0`)
- `npm run build`: **Passed** (exit code `0`, Next.js `16.4.6` Turbopack, 28 routes built)
- `npm audit`: **24 vulnerabilities** (2 critical, 9 high, 12 moderate, 1 low — see Section E)

---

## J. Untested Areas
- Authenticated Firebase Auth sign-in/sign-up/sign-out and live Firestore reads/writes (`users/{uid}`, `saved`, `favorites`, `watch-progress`, `anime_comments`).
- Live AniList OAuth code exchange and `POST /api/anilist/sync` against AniList servers.
- Live Cloudinary image upload (`POST /api/profile/upload`).
- OS/browser fullscreen persistence in a non-headless desktop browser during Auto Play Next.
- End-to-end video decoding inside third-party cross-origin iframes (MegaPlay / VidRift).

---

## K. Remaining Work (Prioritized)

- **P1:** Decide whether to remove or replace the legacy YouTube hover-preview pipeline (`app/api/anime/trailer`, `app/lib/youtubeIframeApi.ts`, `AnimeCardHoverPreview.tsx`) with Vimeo/native-only previews.
- **P2:** Add LRU/size bounds to module-level caches in `app/lib/tmdb.ts`; sanitize raw `error.message` in remaining 500 handlers (`app/api/anime/home`, `browse`, `[id]`, `trailer`, `profile/upload`); tighten `firestore.rules` field/scheme validation on `users/{uid}` and `anime_comments`; remove redundant client `saveAniListConnection`/`disconnectAniList` writes after server OAuth calls.
- **P3:** Refactor `AnimeCard.tsx` nested `role="link"` + `<Link>` markup; use ref for `AnimeHero` drag snap; clean up unused exports/props in `playbackPreferences.ts`, `PlaybackSurface.tsx`, and `WatchControlsBar.tsx`; decide fate of `/explore` stub route.

---

## L. Final Verdict

**Conditionally Production Ready.**  
Core discovery, detail, watch/playback, and security boundaries compile cleanly and pass automated production CDP verification with zero console/page errors, zero horizontal overflow, and verified Auto Play Next quiet-playback behavior. Before public production launch, complete a manual desktop verification pass for OS-level fullscreen auto-advance and an authenticated staging pass covering Firebase Auth, Firestore writes, AniList OAuth sync, and Cloudinary uploads.
