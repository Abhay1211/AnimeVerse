# AnimeVerse — Phase 1: Critical Security Verification & Hardening Report

**Date:** 2026-12-03  
**Branch:** `master` (all existing uncommitted changes preserved; no staging, commits, pushes, or resets executed)  

---

## 1. Executive Summary

This focused security review audited four critical areas in AnimeVerse:
- **Investigation A:** Synopsis HTML sanitization (`AnimeDetailOverviewTab.tsx`)
- **Investigation B:** Firestore `sync_library` cooldown (`app/api/anilist/sync/route.ts`)
- **Investigation C:** AniList OAuth redirect validation (`app/api/auth/anilist/authorize/route.ts` & `exchange/route.ts`)
- **Investigation D:** Watch provider failover and cancellation (`app/hooks/useWatchSources.ts`)

Confirmed vulnerabilities in **A** (bypassable regex-only HTML sanitization + `dangerouslySetInnerHTML`), **C** (`Host`/`X-Forwarded-Host` origin trust and unvalidated `exchange` `redirectUri`), **B** (stale timestamp across transaction retries & unhandled transaction errors), and **D** (missing per-request timeout & request-ID stale-response guard) were fixed with minimal, targeted changes. All unit, Chrome CDP failover, TypeScript, ESLint, and production build checks passed after the final edit.

---

## 2. Files Inspected

- `app/components/anime-detail/AnimeDetailOverviewTab.tsx`
- `app/api/anilist/sync/route.ts`
- `app/api/auth/anilist/authorize/route.ts`
- `app/api/auth/anilist/exchange/route.ts`
- `app/lib/anilistAuth.ts`
- `app/hooks/useWatchSources.ts`
- `firestore.rules`

---

## 3. Findings by Investigation

### Investigation A — Synopsis HTML Sanitization (`AnimeDetailOverviewTab.tsx`)
- **Confirmed Vulnerability (P1):** The previous `sanitizeSynopsisHtml` used regex replacements (`/<\/?([a-zA-Z0-9-]+)(?:\s+[^>]*)?\/?>/g`) and passed output to `dangerouslySetInnerHTML`. Slash-separated payloads such as `<img/src=x onerror=alert(1)>` bypassed the `\s+` requirement and survived intact.
- **Fix Implemented:** Replaced regex sanitization and `dangerouslySetInnerHTML` with a deterministic state-machine HTML tokenizer/AST builder (`parseSynopsisNodes` / `splitSynopsisParagraphNodes` in [app/lib/synopsis.ts](file:///c:/Users/Abhay/animeverse/app/lib/synopsis.ts)) and pure React JSX rendering in [AnimeDetailOverviewTab.tsx](file:///c:/Users/Abhay/animeverse/app/components/anime-detail/AnimeDetailOverviewTab.tsx). Only `<i>`, `<b>`, `<em>`, `<strong>`, and `<br />` elements are constructed; all attributes, `<script>`, `<style>`, `<svg>`, `<math>`, `<img>`, `<a>`, and malformed tags are stripped or rendered as inert React text.
- **Alternate Paths:** Searched `app/` for `dangerouslySetInnerHTML`; none remain.

### Investigation B — Firestore `sync_library` Cooldown (`app/api/anilist/sync/route.ts`)
- **Verified Safe Core Design:** `handleLibrarySync(verifiedUid)` executes after `verifyFirebaseUser(request)` and enforces a 10-second cooldown via `adminDb.runTransaction` on `user_secrets/${verifiedUid}` (locked down with `allow read, write: if false` in `firestore.rules`). Other sync actions (`POST` per-episode sync) use their own separate transaction rate limiter (`lines 528–603`) and are not blocked by `lastLibrarySyncAt`.
- **Hardening Implemented (P2):** Moved `txNow = Date.now()` inside the `runTransaction` callback so transaction retries evaluate the current clock, and wrapped `adminDb.runTransaction` in a `try/catch` returning HTTP `503` (`SYNC_UNAVAILABLE`) on transient Firestore errors.

### Investigation C — AniList OAuth Redirect Validation (`authorize` & `exchange`)
- **Confirmed Vulnerability (P1/P2):**
  1. `authorize/route.ts` previously compared `parsedRedirect.origin === new URL(request.url).origin`, which trusts incoming `Host` / `X-Forwarded-Host` headers.
  2. `exchange/route.ts` accepted `body.redirectUri` without validating it or binding it to the `oauth_states` record.
- **Fix Implemented:** Added [app/lib/server/anilistRedirect.ts](file:///c:/Users/Abhay/animeverse/app/lib/server/anilistRedirect.ts) (`validateAniListRedirectUri`) used by both [authorize/route.ts](file:///c:/Users/Abhay/animeverse/app/api/auth/anilist/authorize/route.ts) and [exchange/route.ts](file:///c:/Users/Abhay/animeverse/app/api/auth/anilist/exchange/route.ts):
  - Rejects `//`, `\`, `%2f`, `%5c`, `..`, userinfo (`user:pass@`), query strings, and fragments.
  - Allows only exact paths `/profile` and `/profile/anilist`.
  - Validates origin against server-configured env origins (`ANILIST_REDIRECT_ORIGIN`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_URL`, `APP_URL`, `VERCEL_URL`), or strict non-forwarded `http://localhost` / `http://127.0.0.1` loopback when no app URL env var is configured.
  - Stores `redirectUri` inside `oauth_states/{stateNonce}` in `authorize` and verifies an exact match during atomic single-use consumption in `exchange`.

### Investigation D — Provider Failover & Cancellation (`app/hooks/useWatchSources.ts`)
- **Confirmed Hardening Gaps (P2):**
  1. `loadSource()` had no request timeout if `/api/anime/watch` stalled.
  2. When `!isKnownProvider && data.selectedProvider` triggered `router.replace`, execution continued to set the old `source` before URL replacement completed.
  3. Explicit `requestIdRef` sequence tracking ensures stale responses cannot overwrite newer episode/anime selections.
- **Fix Implemented:** Added `requestIdRef`, a 12,000ms `timedOut`-aware `AbortController` timeout, and an early `return` after unknown-provider `router.replace` in [useWatchSources.ts](file:///c:/Users/Abhay/animeverse/app/hooks/useWatchSources.ts).

---

## 4. Confirmed Vulnerabilities vs. Concerns Ruled Out

| Item | Classification | Status |
| :--- | :--- | :--- |
| Regex-only synopsis HTML sanitization (`<img/onerror=...>`) | **Confirmed P1** | Fixed (replaced with AST + JSX; zero `dangerouslySetInnerHTML`) |
| `Host`/`X-Forwarded-Host` origin trust in AniList OAuth `authorize` | **Confirmed P1** | Fixed (server-configured origin / non-forwarded loopback check) |
| Unvalidated `redirectUri` in AniList OAuth `exchange` | **Confirmed P2** | Fixed (validated + bound to `oauth_states` nonce) |
| Stale clock / unhandled error in `sync_library` transaction | **Confirmed P2** | Fixed (`txNow` inside transaction + `try/catch` 503) |
| Missing timeout & request-ID guard in `useWatchSources` | **Confirmed P2** | Fixed (12s timeout + `requestIdRef` + early return) |
| Client tampering with `sync_library` cooldown doc | **Ruled Out** | `user_secrets/{uid}` is `allow read, write: if false` in `firestore.rules` |
| Unauthenticated `sync_library` or `authorize` access | **Ruled Out** | Both require `verifyFirebaseUser(request)` (`adminAuth.verifyIdToken`) |

---

## 5. Exact Files Modified / Added

- **Added:** [app/lib/synopsis.ts](file:///c:/Users/Abhay/animeverse/app/lib/synopsis.ts) — deterministic HTML tokenizer/AST builder.
- **Added:** [app/lib/server/anilistRedirect.ts](file:///c:/Users/Abhay/animeverse/app/lib/server/anilistRedirect.ts) — server-side OAuth `redirectUri` validator.
- **Modified:** [AnimeDetailOverviewTab.tsx](file:///c:/Users/Abhay/animeverse/app/components/anime-detail/AnimeDetailOverviewTab.tsx) — pure JSX synopsis rendering without `dangerouslySetInnerHTML`.
- **Modified:** [app/api/anilist/sync/route.ts](file:///c:/Users/Abhay/animeverse/app/api/anilist/sync/route.ts) — `txNow` inside transaction + `503` error handling.
- **Modified:** [app/api/auth/anilist/authorize/route.ts](file:///c:/Users/Abhay/animeverse/app/api/auth/anilist/authorize/route.ts) — trusted-origin `redirectUri` validation + state binding.
- **Modified:** [app/api/auth/anilist/exchange/route.ts](file:///c:/Users/Abhay/animeverse/app/api/auth/anilist/exchange/route.ts) — `redirectUri` validation + state match check.
- **Modified:** [app/hooks/useWatchSources.ts](file:///c:/Users/Abhay/animeverse/app/hooks/useWatchSources.ts) — `requestIdRef`, 12s timeout, early `return` on unknown-provider redirect.

---

## 6. Tests Executed & Actual Results

### Unit Tests (`phase1_unit_tests.mjs` — Node v26.13.0)
- **Synopsis AST Sanitization (5/5 suites passed):** Script injection (`<script>`, `<scr<script>ipt>`), slash-separated & attribute event handlers (`<img/src=x onerror=...>`, `<i onclick=...>`, `<svg onload=...>`), malformed/nested `<style>`/`<math>`/unclosed tags, dangerous `javascript:`/`data:` URLs, and valid `<i>`/`<b>`/`<em>`/`<strong>`/`<br />` formatting preservation.
- **AniList OAuth Redirect Validation (8/8 suites passed):** Valid `/profile` and `/profile/anilist`, external origin rejection, protocol-relative `//evil.com` rejection, `..` and `%2f` traversal rejection, `Host` and `X-Forwarded-Host` header spoofing rejection, valid local loopback, and missing/malformed/userinfo/query rejection.

### Live Production Chrome CDP Tests (`phase1_failover_cdp.mjs` — Chrome 158, `next start -p 3005`)
- **Initial MegaPlay network failure (`Fetch.failRequest`):** Failed over to `provider=vidrift` and mounted VidRift iframe (`https://embed.vidrift.net/embed/anilist/16498/1?fs=parent`).
- **Invalid JSON (`502` HTML) on MegaPlay:** Failed over to `provider=vidrift` and mounted VidRift iframe (`/2`).
- **Rapid episode change (`episode=1` delayed 1200ms → `episode=2` immediate):** Settled on `episode=2` (`https://megaplay.buzz/stream/ani/16498/2/sub`); delayed `episode=1` response did not overwrite state.
- **Unmount mid-fetch + Detail Synopsis Render:** Navigated away mid-fetch to `/anime/16498`, verified `.anime-detail-synopsis-prose` rendered (`textLen: 836`), `consoleErrors: []`, `pageErrors: []`.

### Static & Build Checks (After Final Edit)
- `npx tsc --noEmit`: **Passed** (`TSC=0`)
- `npm run lint`: **Passed** (`LINT=0`)
- `npm run build`: **Passed** (`BUILD=0`, 28 routes built)

---

## 7. Tests That Could Not Be Performed
- **Firestore Emulator / Cross-Instance Concurrency Test:** No local Firebase Emulator Suite (`firebase emulators:start`) or live test user credentials were configured in this workspace, so simultaneous multi-request `sync_library` transactions, transaction retry contention, and multi-user isolation were verified by source inspection rather than live emulator execution.
- **Primary-Provider 12s Timeout Runtime Simulation:** Confirmed in source (`useWatchSources.ts`); not waited out for 12s in the CDP script.

---

## 8. Remaining Limitations
- When no `NEXT_PUBLIC_APP_URL` / `APP_URL` / `ANILIST_REDIRECT_ORIGIN` / `VERCEL_URL` is set in production, `validateAniListRedirectUri` intentionally restricts non-configured deployments to non-forwarded `localhost` / `127.0.0.1` loopback origins. Production deployments behind a reverse proxy **must** configure `NEXT_PUBLIC_APP_URL` (or `ANILIST_REDIRECT_ORIGIN` / `APP_URL`) so legitimate callbacks succeed.

---

## 9. P0/P1/P2/P3 Classification
- **P0:** None.
- **P1:** Synopsis HTML regex bypass / `dangerouslySetInnerHTML` (**Fixed**); AniList OAuth `Host`/`X-Forwarded-Host` origin trust (**Fixed**).
- **P2:** OAuth `exchange` `redirectUri` validation & state binding (**Fixed**); `sync_library` retry timestamp & error handling (**Fixed**); `useWatchSources` timeout & request-ID guard (**Fixed**).
- **P3:** None remaining in the four audited areas.

---

## 10. Final Production-Security Assessment

**Verified & Hardened (Conditionally Ready for Production Deployment):** All confirmed P1/P2 defects in the four audited areas are fixed and verified by unit tests, Chrome CDP failover tests, TypeScript, ESLint, and production build. Ensure `NEXT_PUBLIC_APP_URL` (or `ANILIST_REDIRECT_ORIGIN`) is configured in the production environment and run a staging Firestore concurrency check against `POST /api/anilist/sync` with an authenticated test account.
