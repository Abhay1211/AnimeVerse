# AnimeVerse — Phase 3: Final Engineering Cleanup & Production Hardening Report

**Date:** 2026-12-03  
**Branch:** `master` (all existing user changes preserved; no staging, commits, pushes, resets, `.env*` modifications, or Firestore rules deployments)  

---

## 1. Executive Summary

Phase 3 resolved the remaining verified P2/P3 engineering, security, performance, and accessibility findings from the production-readiness audit while preserving all Phase 1 security hardening and Phase 2 playback improvements. All TypeScript, ESLint, Next.js production build, unit, and Chrome CDP regression checks passed after the final edit with zero console or page errors.

---

## 2. Findings Verified Against Current Source

- **Unbounded TMDB caches (`app/lib/tmdb.ts`):** Confirmed all 5 module-level `Map<string, Promise<...>>` caches (`artworkCache`, `youtubePlayabilityCache`, `showcaseTrailerCache`, `trailerCache`, `episodeImageCache`) had no size limit. *(Note: `app/lib/trailers.ts` was already bounded to 500 entries in the prior audit pass.)*
- **API 500 error leakage:** Confirmed `app/api/anime/home/route.ts`, `browse/route.ts`, `[id]/route.ts`, `trailer/route.ts`, and `profile/upload/route.ts` still returned raw `error.message` / GraphQL error messages / upstream `xCldError` strings in client responses. *(`app/api/anime/watch/route.ts` was already fixed.)*
- **AnimeCard nested interactive elements & mount re-renders (`app/components/AnimeCard.tsx`):** Confirmed `<article role="link">` nested a `<Link className="anime-card-watch">` and `setCardElement(node)` triggered an extra render per mounted card even though `cardElement` was never passed to `AnimeCardHoverPreview`.
- **AnimeHero stale drag state (`app/components/AnimeHero.tsx`):** Confirmed `endDrag` computed `Math.round(dragUnits)` from React state rather than a live ref.
- **Dead exports (`app/lib/playbackPreferences.ts`):** Confirmed 6 unused skip-preference helpers (`getAutoSkipIntroPreference`, `setAutoSkipIntroPreference`, `getAutoSkipOutroPreference`, `setAutoSkipOutroPreference`, `useAutoSkipIntro`, `useAutoSkipOutro`) had zero references across `app/`.

---

## 3. Files Changed & Rationale

| File | Rationale |
| :--- | :--- |
| [app/lib/tmdb.ts](file:///c:/Users/Abhay/animeverse/app/lib/tmdb.ts) | Added `BoundedPromiseCache` (500-entry LRU) for all 5 TMDB Promise caches. |
| [app/api/anime/home/route.ts](file:///c:/Users/Abhay/animeverse/app/api/anime/home/route.ts) | Replaced raw `error.message` in HTTP 500 with `"Failed to fetch homepage anime"`. |
| [app/api/anime/browse/route.ts](file:///c:/Users/Abhay/animeverse/app/api/anime/browse/route.ts) | Replaced raw `error.message` in both 500 paths with `"Failed to fetch anime"`. |
| [app/api/anime/[id]/route.ts](file:///c:/Users/Abhay/animeverse/app/api/anime/%5Bid%5D/route.ts) | Replaced raw `result.errors[0].message` in 500 response with `"Failed to fetch anime details"`. |
| [app/api/anime/trailer/route.ts](file:///c:/Users/Abhay/animeverse/app/api/anime/trailer/route.ts) | Replaced raw `error.message` in 500 response with `"Failed to resolve trailer"`. |
| [app/api/profile/upload/route.ts](file:///c:/Users/Abhay/animeverse/app/api/profile/upload/route.ts) | Logged upstream/network/internal errors server-side; returned generic client messages without `xCldError` or raw exception strings. |
| [app/components/AnimeCard.tsx](file:///c:/Users/Abhay/animeverse/app/components/AnimeCard.tsx) | Replaced `<article role="link">` + nested `<Link>` with a sibling stretched `<Link className="anime-card-cover-link">`; removed unused `cardElement` state and `useRouter`. |
| [app/globals.css](file:///c:/Users/Abhay/animeverse/app/globals.css) | Added `.anime-card-cover-link` positioning and `:has(.anime-card-cover-link:focus-visible)` focus styling. |
| [app/components/AnimeHero.tsx](file:///c:/Users/Abhay/animeverse/app/components/AnimeHero.tsx) | Added `dragUnitsRef` synced on pointer move and read in `endDrag` to prevent stale-state snaps. |
| [app/lib/playbackPreferences.ts](file:///c:/Users/Abhay/animeverse/app/lib/playbackPreferences.ts) | Removed the 6 proven-unused intro/outro skip helper exports. |

---

## 4. TMDB Cache Implementation & Limits

- **Implementation:** `BoundedPromiseCache<T>` in [app/lib/tmdb.ts](file:///c:/Users/Abhay/animeverse/app/lib/tmdb.ts) wraps `Map<string, Promise<T>>` with a `MAX_TMDB_CACHE_ENTRIES = 500` cap per cache (`artworkCache`, `youtubePlayabilityCache`, `showcaseTrailerCache`, `trailerCache`, `episodeImageCache`).
- **Behavior:** `get(key)` refreshes LRU recency (`delete` + `set`), `set(key, promise)` evicts the oldest key when `size >= 500`, and `.catch(...)` error handlers continue calling `.delete(key)` so failed lookups are never retained. Concurrent callers for the same key share the exact in-flight `Promise`.

---

## 5. API Error-Handling Improvements

- All 5 audited route groups (`home`, `browse`, `[id]`, `trailer`, `profile/upload`) now log detailed diagnostics exclusively to server `console.error` (never logging tokens, keys, or secrets) and return stable generic client-facing messages (`"Failed to fetch homepage anime"`, `"Failed to fetch anime"`, `"Failed to fetch anime details"`, `"Failed to resolve trailer"`, `"Image upload failed. Please try a different image."`, `"Internal server error."`) with appropriate HTTP `400`/`500`/`502` statuses.

---

## 6. Firestore Rules Review & Remaining Risks

- **Static Review ([firestore.rules](file:///c:/Users/Abhay/animeverse/firestore.rules)):**
  - `user_secrets/{uid}` and `oauth_states/{stateId}` are completely denied to clients (`allow read, write: if false`).
  - `users/{uid}` and subcollections (`recentlyViewed`, `saved`, `favorites`, `watch-progress`) strictly enforce `request.auth != null && request.auth.uid == uid`.
  - `anime_comments/{scopeId}/comments/{commentId}` enforces `userId == request.auth.uid`, string length bounds, non-blank text, and integer `episode`.
- **Client Access Paths Verified:** `app/auth/authActions.ts`, `app/lib/profileStorage.ts`, `app/lib/anilistAuth.ts`, `app/lib/saved.ts`, `app/lib/favorites.ts`, `app/lib/recentlyViewed.ts`, `app/lib/comments.ts`.
- **Remaining Risks (Not Modified Without Emulator):** `users/{uid}` does not yet restrict client-writable fields (e.g., `anilist` metadata), and `anime_comments` does not validate `userAvatar` URL scheme. Because Firebase CLI/Emulator is unavailable locally, tightening `users/{uid}` rules was deferred to staging emulator testing to avoid breaking legitimate `authActions` / `profileStorage` merges.

---

## 7. AnimeCard Accessibility Changes

- Removed `role="link"`, `tabIndex={0}`, `onClick`, and `onKeyDown` from `<article className="anime-card">`.
- Added a sibling `<Link href={`/anime/${id}`} className="anime-card-cover-link" aria-label={title} />` (`z-index: 1`) and elevated `<Link className="anime-card-watch relative z-[2]">` (`z-index: 2`).
- Verified in Chrome CDP: `homeCards` (`100` cards) and `browseCards` (`24` cards) had `roleLinkCards: 0` and `nestedLinks: 0`.
- Also removed `cardElement` state, eliminating ~100+ extra mount re-renders on `/anime`.

---

## 8. AnimeHero Performance Changes

- Added `dragUnitsRef` in [AnimeHero.tsx](file:///c:/Users/Abhay/animeverse/app/components/AnimeHero.tsx) so `endDrag` snaps using `Math.round(dragUnitsRef.current)` instead of potentially stale React `dragUnits` state when `pointermove` and `pointerup` occur in the same frame.
- Preserved `dragUnits` state for smooth rendering, autoplay, and `prefers-reduced-motion` guards.

---

## 9. Dead-Code & Route Decisions

- **Removed (Safe, Proven Unused):** 6 unused skip helpers in `app/lib/playbackPreferences.ts`.
- **Kept with Documented Recommendation:**
  - `/explore` (`app/explore/page.tsx`): Currently unlinked from `AnimeNavbar`, with 3 of 4 destination cards marked "COMING SOON". **Recommendation:** Either redirect `/explore` → `/anime` in `next.config.ts` or link it once `/manga` / `/movies` / `/ai` are ready; not deleted unilaterally as it is a product-level route decision.
  - `/library` vs `/profile/my-list`: Both remain active (linked from `app/page.tsx` and `credits/page.tsx`), preserved intact.

---

## 10. YouTube Hover-Preview Recommendation & Implementation Status

- **Current Usage:** `AnimeCardHoverPreview.tsx` (loaded dynamically by `AnimeCard.tsx` on desktop hover) calls `/api/anime/trailer` (which calls `getTmdbTrailers()` for `trailerId`) and loads `youtubeIframeApi.ts` (`https://www.youtube.com/iframe_api`) for muted hover video previews on homepage/browse cards.
- **Detail-Page Isolation:** Anime detail pages (`AnimeTrailerShowcase.tsx`, `app/lib/trailers.ts`) remain **100% YouTube-free** (Vimeo/direct-media only).
- **Decision & Status:** **Kept intact** for Phase 3 so working desktop card hover previews are not silently broken. **Recommended next step:** Replace `AnimeCardHoverPreview`'s YouTube embed with TMDB Vimeo/backdrop preview or remove `trailerId`/`youtubeIframeApi.ts` once a non-YouTube preview source is approved.

---

## 11. Test Commands & Actual Outcomes

| Check | Outcome | Details |
| :--- | :--- | :--- |
| `npx tsc --noEmit` | **Passed** (`TSC=0`) | Zero TypeScript errors after final edit |
| `npm run lint` | **Passed** (`LINT=0`) | Zero ESLint errors/warnings after final edit |
| `npm run build` | **Passed** (`BUILD=0`) | Next.js 16.4.6 production build, 28 routes |
| `phase1_unit_tests.mjs` | **Passed** | Synopsis AST (5/5) + AniList OAuth redirect validation (8/8) |
| `phase3_verify.mjs` (CDP) | **Passed** | `/anime` (`100` cards) & `/browse` (`24` cards): `roleLinkCards: 0`, `nestedLinks: 0`; `AnimeHero` drag changed active slide (`heroChanged: true`); `consoleErrors: []`, `pageErrors: []` |
| `phase1_failover_cdp.mjs` (CDP) | **Passed** | MegaPlay network fail → VidRift, `502` HTML → VidRift, rapid episode switch stale-response rejection, `/anime/16498` JSX synopsis (`textLen: 836`), `consoleErrors: []`, `pageErrors: []` |
| `phase2_desktop_playback.mjs` (CDP) | **Passed (Partial Fullscreen)** | MegaPlay, VidRift, `?episode=-5`, unauth `/profile/anilist`, cross-season Auto Play Next (`16498` Ep 25 → `20958` Ep 1); `requestFullscreen` blocked by synthetic CDP gesture (`desktopFsBeforeEnd: false`) |

---

## 12. Remaining Staging / Release Blockers

1. **Configure `NEXT_PUBLIC_APP_URL` (or `ANILIST_REDIRECT_ORIGIN`)** in production environment for AniList OAuth callbacks.
2. **Staging Verification Required (No Local Emulator/Credentials):**
   - Firebase Auth sign-in/out & Firestore rules (`users/{uid}`, `saved`, `favorites`, `watch-progress`, `anime_comments`, and `sync_library` concurrent cooldown).
   - Live AniList OAuth flow (`authorize` → `exchange` → `sync_library` → `unlink`).
   - Live Cloudinary upload (valid JPG/PNG/WebP, spoofed signature rejection, >5 MB rejection).
   - Manual desktop browser click into OS fullscreen followed by Auto Play Next.
3. **Product Decisions Open:** Legacy YouTube hover-preview migration (`AnimeCardHoverPreview.tsx`) and `/explore` route disposition.
