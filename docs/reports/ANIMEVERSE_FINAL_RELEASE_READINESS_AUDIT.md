# AnimeVerse — Final Release Readiness Audit

**Date:** 2026-12-03  
**Audit Mode:** Strictly Read-Only (zero source, config, `.env*`, or Git state modifications)  

---

## 1. Executive Verdict

**Verdict:** **CONDITIONALLY READY**

There are **zero known P0 or P1 code blockers** in the audited source tree. All Phase 1–3 security, playback, API, performance, and accessibility fixes were independently verified in source and pass `npx tsc --noEmit` (`0`), `npm run lint` (`0`), `npm run build` (`0`), and security unit tests (`phase1_unit_tests.mjs`). Public launch remains gated on **staging verification** of live third-party/authenticated integrations (Firebase Auth & Firestore rules, concurrent `sync_library` cooldown, live AniList OAuth & sync, live Cloudinary uploads, hardware desktop fullscreen auto-advance, and live stream decoding inside MegaPlay/VidRift) and **two product decisions** (legacy YouTube hover-preview and `/explore` route).

---

## 2. Audit Scope & Methodology

- Inspected the four prior engineering reports (`ANIMEVERSE_PRODUCTION_READINESS_REPORT.md`, `ANIMEVERSE_PHASE_1_SECURITY_VERIFICATION.md`, `ANIMEVERSE_PHASE_2_REAL_WORLD_VERIFICATION.md`, `ANIMEVERSE_PHASE_3_ENGINEERING_CLEANUP.md`).
- Independently verified current source implementations across synopsis rendering, AniList OAuth, Firestore rules & sync, playback security & failover, API error handlers, TMDB caches, `AnimeCard`, `AnimeHero`, YouTube hover-preview usage, and `/explore`.
- Executed safe, non-destructive verification commands (`npx tsc --noEmit`, `npm run lint`, `npm run build`, `phase1_unit_tests.mjs`) directly during this audit.

---

## 3. Repository Integrity & Git Status

- **Current Branch:** `master` tracking `origin/master`
- **HEAD Commit:** `b831e9e` (`fix(playback): preserve fullscreen across auto-play next episode and seasons`)
- **Staged Changes:** None (`git diff --cached --stat` empty)
- **Unstaged Modifications (35 tracked files):** `AGENTS.md`, `app/anime/[id]/page.tsx`, `app/anime/[id]/watch/page.tsx`, `app/api/anilist/sync/route.ts`, `app/api/anime/[id]/route.ts`, `app/api/anime/browse/route.ts`, `app/api/anime/home/route.ts`, `app/api/anime/trailer/route.ts`, `app/api/anime/watch/route.ts`, `app/api/auth/anilist/authorize/route.ts`, `app/api/auth/anilist/exchange/route.ts`, `app/api/profile/upload/route.ts`, `app/browse/page.tsx`, `app/components/AnimeCard.tsx`, `app/components/AnimeHero.tsx`, `app/components/AnimeVerseVideoPlayer.tsx`, `app/components/FilterDropdown.tsx`, `app/components/GenreFilter.tsx`, `app/components/PlaybackSurface.tsx`, `app/components/VideoPlayer.tsx`, `app/components/anime-detail/*` (9 files), `app/data/collections.ts`, `app/genre/[genre]/page.tsx`, `app/globals.css`, `app/hooks/useWatchSources.ts`, `app/lib/playbackPreferences.ts`, `app/lib/providers/megaplay.ts`, `app/lib/tmdb.ts`, `app/lib/trailers.ts`, `app/profile/anilist/page.tsx`, `package-lock.json`, `package.json`, `skills-lock.json`
- **Untracked Items (6 paths):** `.agents/skills/gravitas/`, `app/components/browse/`, `app/lib/browseCache.ts`, `app/lib/server/anilistRedirect.ts`, `app/lib/synopsis.ts`, `docs/reports/`
- **Audit Integrity:** Zero files were modified, staged, committed, pushed, or reset by this audit (aside from creating this report).

---

## 4. Security Findings

- **Synopsis Rendering (`app/lib/synopsis.ts`, `AnimeDetailOverviewTab.tsx`):** Verified zero `dangerouslySetInnerHTML` usages remain across `app/`. `splitSynopsisParagraphNodes` uses a deterministic state-machine AST parser allowing only `<i>`, `<b>`, `<em>`, `<strong>`, and `<br />` with zero attributes, rendering pure React JSX.
- **AniList OAuth (`app/lib/server/anilistRedirect.ts`, `authorize/route.ts`, `exchange/route.ts`):** Verified trusted server-side origin validation (`ANILIST_REDIRECT_ORIGIN`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_URL`, `APP_URL`, `VERCEL_URL`, or non-forwarded loopback), exact `/profile` and `/profile/anilist` path allowlist, rejection of `//`, `\`, `%2f`, `%5c`, `..`, userinfo/query/hash, and single-use atomic `oauth_states` transaction binding `redirectUri` between `authorize` and `exchange`. AES-256-GCM encryption protects stored tokens in `user_secrets/{uid}`.
- **Firebase & Firestore (`firestore.rules`, `app/api/anilist/sync/route.ts`):** Verified `user_secrets/{uid}` and `oauth_states/{stateId}` deny all client reads/writes (`allow read, write: if false`), `users/{uid}` and subcollections enforce owner-only access (`request.auth.uid == uid`), and `sync_library` enforces a 10s cooldown inside `adminDb.runTransaction` after `verifyFirebaseUser(request)`.
- **Playback Security (`PlaybackSurface.tsx`, `useWatchSources.ts`):** Verified strict `event.origin` and `event.source === iframeRef.current?.contentWindow` validation, explicit provider message allowlist, `AbortController` + `requestIdRef` stale-response protection + 12s timeout + `["megaplay", "vidrift"]` failover fallback.

---

## 5. API & Data-Handling Findings

- Audited all `app/api/**/*.ts` HTTP `500` handlers (`anilist/sync`, `anime/home`, `anime/browse`, `anime/[id]`, `anime/trailer`, `anime/trending`, `anime/watch`, `auth/anilist/*`, `profile/upload`).
- Confirmed raw exception messages, GraphQL errors, `xCldError`, and credentials are **not** returned in `500` responses; diagnostic errors are logged server-side only.
- Protected endpoints enforce `verifyFirebaseUser(request)`; `/api/profile/upload` enforces MIME type, 5 MB limit, and JPEG/PNG/WebP magic-byte signatures.

---

## 6. Performance & Accessibility Findings

- **Caches (`app/lib/tmdb.ts`, `app/lib/trailers.ts`):** Verified `BoundedPromiseCache` (500-entry LRU) bounds all 5 TMDB caches and `trailerCache` is capped at 500 entries while preserving Promise deduplication and error eviction.
- **`AnimeCard.tsx` & `app/globals.css`:** Verified `<article className="anime-card">` no longer carries `role="link"` or nested `<Link>` elements; sibling `<Link className="anime-card-cover-link">` (`z-index: 1`) and `WATCH` `<Link>` (`z-index: 2`) preserve keyboard focus and navigation without `cardElement` mount re-renders.
- **`AnimeHero.tsx`:** Verified `dragUnitsRef` prevents stale-state drag snaps and autoplay respects `prefers-reduced-motion`.

---

## 7. Product Decisions

### A. Legacy YouTube Hover Preview (`AnimeCardHoverPreview.tsx`, `youtubeIframeApi.ts`, `/api/anime/trailer`)
- **Current Usage:** Used exclusively by desktop hover previews on `AnimeCard` (`AnimeCardHoverPreview.tsx` calls `/api/anime/trailer` and loads `https://www.youtube.com/iframe_api`). Detail-page trailers (`AnimeTrailerShowcase.tsx`, `app/lib/trailers.ts`) are completely YouTube-free.
- **Impact:** Does not break detail-page trailer policy, but introduces third-party YouTube iframe/tracking script loads on desktop card hover.
- **Recommended Decision:** Keep working for launch if desktop hover video previews are desired; schedule a post-launch P2 migration to Vimeo/backdrop-only hover previews (or disable YouTube fallback in `/api/anime/trailer`) if strict site-wide YouTube elimination is required.

### B. `/explore` Route (`app/explore/page.tsx`)
- **Current Usage:** Unlinked from `AnimeNavbar.tsx`; 3 of 4 destination cards (`/manga`, `/movies`, `/ai`) are "COMING SOON" stubs.
- **Recommended Decision:** **Redirect `/explore` → `/anime`** in `next.config.ts` (temporary `permanent: false`) until `/manga` / `/movies` / `/ai` are implemented, so direct visitors do not land on an unlinked stub hub.

---

## 8. Verification Commands & Actual Results

### Executed in This Audit (Read-Only)
| Command | Outcome | Notes |
| :--- | :--- | :--- |
| `npx tsc --noEmit` | **Passed** (`TSC=0`) | Zero TypeScript errors |
| `npm run lint` | **Passed** (`LINT=0`) | Zero ESLint errors/warnings |
| `npm run build` | **Passed** (`BUILD=0`) | Next.js 16.4.6 production build, 28 routes |
| `node .../phase1_unit_tests.mjs` | **Passed** | Synopsis AST (5/5) + AniList OAuth redirect validation (8/8) |

### Executed in Previous Phases (Not Re-Run in Read-Only Audit)
- **Phase 3 CDP (`phase3_verify.mjs`):** Passed (`/anime` 100 cards & `/browse` 24 cards non-nested links; `AnimeHero` drag; `consoleErrors: []`, `pageErrors: []`).
- **Phase 2 Desktop Chrome (`phase2_desktop_playback.mjs`) & Phase 1 CDP (`phase1_failover_cdp.mjs`):** Passed MegaPlay/VidRift mount, network/`502` failover, stale-response rejection, `?episode=-5`, and cross-season Auto Play Next (`16498` Ep 25 → `20958` Ep 1).
- **Phase 2 API Auth Boundary (`phase2_api_boundary.mjs`):** Passed (`401 UNAUTHORIZED` on all 9 unauthenticated/invalid-token requests).

---

## 9. Unverified Integrations & Staging Requirements

The following could not be executed locally due to missing `firebase` CLI/Emulator, isolated staging test accounts, and headless/CDP constraints:
1. Firebase Auth sign-in/sign-out/token-expiry and Firestore security rules (`users/{uid}` field tightening, `saved`, `favorites`, `watch-progress`, `anime_comments`).
2. Concurrent `sync_library` cooldown contention and retries across serverless instances.
3. Live AniList OAuth code exchange, `oauth_states` replay/expiry, and live `sync_library` GraphQL mutations.
4. Live Cloudinary authenticated uploads (valid JPEG/PNG/WebP, spoofed signature rejection, >5 MB rejection).
5. Genuine hardware desktop click into OS fullscreen (`document.fullscreenElement`) during Auto Play Next.
6. Live third-party stream decoding inside cross-origin MegaPlay and VidRift iframes.

---

## 10. P0/P1/P2/P3 Findings

- **P0 (Critical):** None.
- **P1 (High):** None in verified source code.
- **P2 (Medium — Non-Blocking / Staging-Verified):**
  1. Production env var `NEXT_PUBLIC_APP_URL` / `ANILIST_REDIRECT_ORIGIN` must be configured in deployment (`app/lib/server/anilistRedirect.ts`).
  2. `users/{uid}` client-writable field tightening in `firestore.rules` and `anime_comments` `userAvatar` scheme validation (verify with Firebase Emulator / staging before deploying rule changes).
  3. Legacy YouTube hover-preview pipeline (`AnimeCardHoverPreview.tsx`, `/api/anime/trailer`, `youtubeIframeApi.ts`).
  4. Unverified staging integrations listed in Section 9.
- **P3 (Low):**
  1. Unlinked `/explore` stub route (`app/explore/page.tsx`).
  2. Redundant client `saveAniListConnection` / `disconnectAniList` Firestore writes after server OAuth calls (`app/lib/anilistAuth.ts`).
  3. `npm audit` transitive dependency advisories (`24` total reported in Phase 0; requires controlled maintenance update, never `npm audit fix --force`).

---

## 11. Final Release Checklist

### A. Verified and Ready
- [x] TypeScript (`npx tsc --noEmit` = `0`), ESLint (`npm run lint` = `0`), and Next.js production build (`npm run build` = `0`).
- [x] Synopsis AST JSX rendering (`app/lib/synopsis.ts`, zero `dangerouslySetInnerHTML`).
- [x] AniList OAuth trusted-origin + state-bound `redirectUri` validation (`phase1_unit_tests.mjs` 8/8).
- [x] Unauthenticated/invalid-token API `401` enforcement and sanitized `500` responses across `app/api`.
- [x] TMDB & trailer bounded LRU caches (`500` entries max).
- [x] Watch provider failover, cancellation, stale-response protection, and `PlaybackSurface` exact-origin `postMessage` checks.
- [x] `AnimeCard` sibling link accessibility (`roleLinkCards: 0`, `nestedLinks: 0`) and `AnimeHero` `dragUnitsRef`.

### B. Staging Verification Required
- [ ] Firebase Auth sign-in/sign-out/expired-token flows & Firestore rules (`users/{uid}`, library subcollections, `anime_comments`).
- [ ] Concurrent `sync_library` 10s cooldown requests under Firestore transaction contention.
- [ ] Live AniList OAuth flow (`authorize` → `exchange` → `sync_library` → `unlink`) with `NEXT_PUBLIC_APP_URL` configured.
- [ ] Live Cloudinary authenticated uploads (valid JPG/PNG/WebP, spoofed signature, >5 MB).
- [ ] Genuine hardware desktop click into OS fullscreen followed by Auto Play Next.
- [ ] Live third-party stream decoding inside MegaPlay and VidRift embeds.

### C. Product Decisions Required
- [ ] Decide YouTube hover-preview strategy (`AnimeCardHoverPreview.tsx` / `/api/anime/trailer` / `youtubeIframeApi.ts`).
- [ ] Decide `/explore` route strategy (recommended: redirect to `/anime` until destinations launch).

### D. Must Be Fixed Before Launch
- [ ] None at the source-code level (no verified P0/P1 code blockers). Ensure `NEXT_PUBLIC_APP_URL` (or `ANILIST_REDIRECT_ORIGIN`) is set in production environment configuration before enabling AniList OAuth.

---

## 12. Explicit Launch Recommendation

**Recommendation: CONDITIONALLY READY** — Proceed to **staging deployment** with `NEXT_PUBLIC_APP_URL` / `ANILIST_REDIRECT_ORIGIN` configured, execute the 6 staging verification checks in Section 11B, confirm the two product decisions in Section 11C, and then promote to production.
