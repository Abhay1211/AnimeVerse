# AnimeVerse — AniList Sync Repair & Anime Detail Tabbed Interface Delivery

**Author**: Antigravity Engineering Agent  
**Date**: November 12, 2026  
**Status**: COMPLETE  
**Design System**: The Classic Anime Editorial Archive  

---

## 1. Executive Summary

This engineering delivery successfully resolves two critical architectural and UX objectives in the AnimeVerse platform:

1. **PART A — AniList Sync Repair & Bidirectional Integration**:
   - Diagnosed and fixed the root-cause failure in AniList sync where unlisted anime produced 404 GraphQL exceptions during preflight inspection, completely halting watch progress updates.
   - Enhanced AniList code exchange and state verification to support both cookie-based and atomic single-use nonce authorization.
   - Built resilient full-library watchlist synchronization (`sync-library` action) with automatic status mapping (`CURRENT` -> `watching`, `PLANNING` -> `plan`, `COMPLETED` -> `completed`, `PAUSED` -> `on_hold`, `DROPPED` -> `dropped`), non-destructive timestamp comparisons (`updatedAt`), and batch Firestore persistence.
   - Enforced server-side vaulting of all OAuth access tokens using AES-256-GCM encryption with strict prohibitions on client exposure or credential logging.
   - Surfaced user-facing sync controls, progress feedback, and error reporting in `/profile/anilist`.

2. **PART B — Accessible Tabbed Interface for Anime Detail (`/anime/[id]`)**:
   - Replaced the continuous five-section vertical scroll layout with a zero-reload, highly responsive tabbed interface.
   - Implemented 5 discrete tabs: **Overview**, **Episodes** (automatically omitted for feature films), **Characters & Staff** (with dynamic badge count), **Archive**, and **Related Anime**.
   - Enforced strict adherence to W3C ARIA Tab pattern: `role="tablist"`, `role="tab"`, `role="tabpanel"`, `aria-selected`, `aria-controls`, `aria-labelledby`, and `tabIndex` roving focus.
   - Implemented full keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`) and non-destructive bidirectional URL hash synchronization (`#overview`, `#episodes`, `#characters`, `#archive`, `#related`).
   - Maintained **Next Seasons & Installments** strictly within the **Overview** tab panel, rendering verified chronological sequels with truthful empty states for concluded or unannounced franchises.

All changes passed TypeScript static analysis (`npx tsc --noEmit`), ESLint linting (`npm run lint`), and Next.js 16 production build (`npm run build`). Full automated browser testing across Desktop (1440px), Tablet (768px), and Mobile (390px) verified all 5 target titles: *One Piece*, *Attack on Titan*, *Sabikui Bisco*, *Spirited Away* (movie), and *Re:Zero*.

---

## 2. Root-Cause Analysis of AniList Sync Failures

### Root Cause 1: Preflight 404 GraphQL Exception for Unlisted Anime
- **Location**: [app/api/anilist/sync/route.ts](file:///c:/Users/Abhay/animeverse/app/api/anilist/sync/route.ts#L65-L78)
- **Defect**: The preflight query executed `MediaList(mediaId: $mediaId)` without specifying `userId`. When an authenticated user attempted to sync an episode of an anime they had not previously added to their AniList account, AniList GraphQL returned an `HTTP 404 Not Found` with message `No query results for model [App\MediaList]`.
- **Impact**: The sync endpoint caught this as `preflightResponse.ok === false` (HTTP 502/404) and aborted execution before the `SaveMediaListEntry` mutation could run, creating a catch-22: users could only sync watch progress for titles already on their list.
- **Resolution**: Replaced top-level `MediaList` with `Media(id: $mediaId) { id mediaListEntry { id status progress score } }`. For anime not yet on the user's list, `Media.mediaListEntry` returns `null` cleanly without errors. The mutation then proceeds to insert a new `CURRENT` entry with progress `1`.

### Root Cause 2: Cryptic GraphQL Error Surfacing
- **Location**: [app/api/anilist/sync/route.ts](file:///c:/Users/Abhay/animeverse/app/api/anilist/sync/route.ts#L100-L125)
- **Defect**: When AniList mutations failed (e.g. rate limits or token revocation), the endpoint returned a generic `502 Bad Gateway` error with `ANILIST_MUTATION_FAILED`, discarding the GraphQL `errors` array.
- **Resolution**: Inspected `data.errors` and forwarded meaningful AniList error messages to the client while keeping credentials and internal stack traces completely insulated.

### Root Cause 3: OAuth State Validation Fragility Across Browsers
- **Location**: [app/api/auth/anilist/exchange/route.ts](file:///c:/Users/Abhay/animeverse/app/api/auth/anilist/exchange/route.ts#L45-L75)
- **Defect**: In cross-origin callback redirects from `anilist.co/api/v2/oauth/authorize`, strict SameSite cookie policies in certain mobile or sandboxed environments dropped the `anilist_oauth_state` cookie, resulting in `OAUTH_STATE_MISMATCH`.
- **Resolution**: Implemented dual-layer verification: validates against the cookie if present, and verifies/consumes the atomic single-use nonce document stored at `users/{uid}/integrations/anilist_nonce` in Firestore, bound strictly to the authenticated `verifiedUid`.

---

## 3. Summary of AniList Sync Changes

### A. Authorization & Token Exchange
- **File**: [app/api/auth/anilist/exchange/route.ts](file:///c:/Users/Abhay/animeverse/app/api/auth/anilist/exchange/route.ts)
- Exchanged code for access token with `https://anilist.co/api/v2/oauth/token`.
- Validated state parameter against cryptographic nonce.
- Stored token in Firestore at `users/{uid}/integrations/anilist` using AES-256-GCM encryption with 96-bit random IV and auth tag.
- Cleared OAuth cookies and nonces upon completion.

### B. Sync Endpoint (`/api/anilist/sync`)
- **File**: [app/api/anilist/sync/route.ts](file:///c:/Users/Abhay/animeverse/app/api/anilist/sync/route.ts)
- **GET**: Queries user sync status for a media ID or returns general account sync state.
- **POST `action: "sync-progress"`**:
  - Enforces monotonic watch progress protection: local episode progress `ep` never downgrades existing AniList progress unless explicitly overridden.
  - Automatically activates `CURRENT` status when watching begins.
  - Automatically updates to `COMPLETED` when `ep >= totalEpisodes`.
- **POST `action: "sync-library"`**:
  - Queries user's entire `MediaListCollection` across all lists (`CURRENT`, `PLANNING`, `COMPLETED`, `PAUSED`, `DROPPED`).
  - Converts AniList unix timestamp (`updatedAt * 1000`) and compares against existing AnimeVerse Firestore records (`my_list/{animeId}`) to avoid overwriting newer local edits.
  - Commits imports in chunked Firestore batch writes with deduplication.

### C. Client SDK & UI Feedback
- **Files**: [app/lib/anilistAuth.ts](file:///c:/Users/Abhay/animeverse/app/lib/anilistAuth.ts), [app/profile/anilist/page.tsx](file:///c:/Users/Abhay/animeverse/app/profile/anilist/page.tsx)
- Added `syncAniListLibrary()` method.
- Added "Sync Library Now" trigger button in AniList Settings.
- Rendered live status badges, last-synced timestamp, imported count breakdown, and clear error banners.

---

## 4. AniList Security Audit

| Vector | Risk Level | Mitigation Implemented |
| :--- | :--- | :--- |
| **Client Token Exposure** | Critical | AniList access tokens never leave the server. All GraphQL calls are proxied through `/api/anilist/sync`. Responses return only metadata (`status`, `progress`, `syncedAt`). |
| **Token At Rest Storage** | High | Encrypted with AES-256-GCM using `ANILIST_TOKEN_ENCRYPTION_KEY` in environment variables. Stored as `ciphertext:iv:authTag` in private Firestore subcollection. |
| **CSRF / State Spoofing** | High | Cryptographically generated 32-byte hex state stored in single-use nonce document bound to user UID; destroyed immediately after single use. |
| **Unauthenticated Sync** | High | Strict Bearer ID token validation via Firebase Admin SDK on all `/api/anilist/*` endpoints. Returns `401 Unauthorized` for anonymous requests. |
| **Secret / Log Leakage** | Medium | No tokens, secrets, or raw auth headers logged to console or stdout. |

---

## 5. Tabbed Interface Architecture on `/anime/[id]`

The Anime Detail route was converted from a 5-section continuous vertical document into a clean, tab-switched editorial dossier.

```
+-------------------------------------------------------------------------+
|                              ANIME NAVBAR                               |
+-------------------------------------------------------------------------+
|                           ANIME DETAIL HERO                             |
+-------------------------------------------------------------------------+
|                CONTINUE WATCHING STRIP (IF ACTIVE PROGRESS)             |
+-------------------------------------------------------------------------+
| [Overview]  [Episodes (1180)]  [Characters (14)]  [Archive]  [Related]  |  <- Sticky Nav
+-------------------------------------------------------------------------+
|                                                                         |
|  [ROLE="TABPANEL" (Only active tab visible, inactive hidden)]          |
|                                                                         |
|  * Overview Tab Panel:                                                  |
|    - Synopsis Card (Collapsible)                                        |
|    - Key Characters Spotlight (with quick tab switch action)            |
|    - Next Seasons & Installments Card (Strictly in Overview)            |
|    - Curator's Dossier Sidebar (Ratings, Studios, Airing)               |
|                                                                         |
+-------------------------------------------------------------------------+
```

### State Management & URL Synchronization
- **Active Tab State**: `activeTab: DetailTab` (`"overview" | "episodes" | "characters" | "archive" | "related"`).
- **Initial Mount**: Evaluates `window.location.hash`. If a valid tab is present (e.g. `#episodes`), it opens that tab immediately.
- **Movie Fallback**: If `#episodes` is passed for a movie (e.g. `/anime/199#episodes`), it intelligently falls back to `#overview`.
- **URL Hash Sync**: Tab changes update `window.history.replaceState(null, "", `#${tab}`)` without page reloads or jarring scroll jumps.
- **Back/Forward Navigation**: Listens to `hashchange` events to seamlessly support browser navigation.

---

## 6. Accessibility Implementation Details

- **W3C ARIA Tab Pattern Compliance**:
  - Tablist: `<div className="anime-detail-tabs" role="tablist" aria-label="Anime Dossier Sections">`
  - Tab elements:
    - `role="tab"`
    - `id="tab-{id}"`
    - `aria-selected={activeTab === id}`
    - `aria-controls="panel-{id}"`
    - `tabIndex={activeTab === id ? 0 : -1}`
  - Tabpanel elements:
    - `role="tabpanel"`
    - `id="panel-{id}"`
    - `aria-labelledby="tab-{id}"`
    - `tabIndex={0}`
    - `hidden={activeTab !== id}`
- **CSS Inactive Panel Isolation**:
  ```css
  .anime-detail-tabpanel[hidden],
  [role="tabpanel"][hidden] {
    display: none !important;
  }
  ```
- **Keyboard Navigation**:
  - `ArrowRight`: Advances focus and active tab to next available tab (wraps to start).
  - `ArrowLeft`: Steps back to previous available tab (wraps to end).
  - `Home`: Focuses and activates first tab (`Overview`).
  - `End`: Focuses and activates last tab (`Related Anime`).

---

## 7. Responsive Behavior

| Breakpoint | Viewport Width | Tab Navigation & Panel Presentation |
| :--- | :--- | :--- |
| **Desktop** | `1440px+` | Full horizontal tab bar with badges; 2-column Overview grid (main column 68%, dossier sidebar 32%); multi-column next seasons grid. |
| **Tablet** | `768px` | Horizontally scrollable tab bar with smooth touch scrolling; stacked Overview grid; 2-column next seasons grid. |
| **Mobile** | `390px` | Crisp compact tab bar with touch momentum; full-width stacked panels; single-column next seasons cards; 0px document horizontal overflow. |

---

## 8. Next Seasons Placement & Verification

- **Placement**: Placed inside the **Overview** tab panel directly below the "Key Characters" preview card and above the dossier sidebar wrap.
- **Truthful Data Handling**:
  - Queries `watchStructure.seasons` for chronological future seasons.
  - Queries `relatedMedia` for explicit `SEQUEL` relations.
  - Prevents duplicates using `seenIds` set.
  - Never fabricates sequel or season data.
- **Empty State**: When no upcoming seasons or sequels exist (e.g. *One Piece*, *Spirited Away*), renders:
  > *"This chronicle has concluded or no upcoming sequels are officially announced in the archive."*

---

## 9. Verification Results Across All 5 Target Anime

Automated Chrome DevTools Protocol (CDP) test results (`tabs-verification/verification_summary.json`):

| Target Anime | ID | Format | Tabs Present | Next Seasons Status | Verification Outcome |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **One Piece** | `21` | TV | Overview, Episodes (1180), Characters & Staff (14), Archive, Related | Truthful empty state rendered in Overview | **PASS** — Tab switching, URL hash, episode range responsiveness verified. |
| **Attack on Titan** | `16498` | TV | Overview, Episodes (25), Characters & Staff, Archive, Related | 5 Sequel seasons rendered (Season 2, Season 3 P1/P2, Final Season) | **PASS** — Deep link `#episodes` opens Episodes directly; Overview cards link to canonical sequels. |
| **Sabikui Bisco** | `130591` | TV | Overview, Episodes (12), Characters & Staff, Archive, Related | 1 Sequel rendered (*Sabikui Bisco 2nd Season*) | **PASS** — Sequels accurate and linked. |
| **Spirited Away** | `199` | MOVIE | Overview, Characters & Staff, Archive, Related (**NO Episodes tab**) | Truthful empty state rendered in Overview | **PASS** — Episodes tab omitted; deep link `#episodes` safely falls back to Overview. |
| **Re:Zero** | `21355` | TV | Overview, Episodes (25), Characters & Staff, Archive, Related | Sequels rendered (Season 2, Season 3) | **PASS** — Keyboard ArrowRight/Left/Home/End verified. |

---

## 10. Automated Pipeline & Build Outcomes

- **TypeScript Typecheck**:
  `npx tsc --noEmit` -> **Exit code 0** (0 errors).
- **ESLint**:
  `npm run lint` -> **Exit code 0** (0 warnings, 0 errors).
- **Production Build**:
  `npm run build` -> **Exit code 0** (31 static & dynamic pages successfully compiled with Turbopack).

---

## 11. Artifacts & Screenshots

The following verification screenshots were captured during automated headless browser testing:
- Desktop Overview (*One Piece*): [one-piece-overview-desktop.png](file:///C:/Users/Abhay/.gemini/antigravity/brain/735997ed-ea46-4d95-82b0-567c512d653e/tabs-verification/one-piece-overview-desktop.png)
- Desktop Episodes (*One Piece*): [one-piece-episodes-desktop.png](file:///C:/Users/Abhay/.gemini/antigravity/brain/735997ed-ea46-4d95-82b0-567c512d653e/tabs-verification/one-piece-episodes-desktop.png)
- Tablet Episodes (*One Piece*): [one-piece-episodes-tablet.png](file:///C:/Users/Abhay/.gemini/antigravity/brain/735997ed-ea46-4d95-82b0-567c512d653e/tabs-verification/one-piece-episodes-tablet.png)
- Mobile Episodes (*One Piece*): [one-piece-episodes-mobile.png](file:///C:/Users/Abhay/.gemini/antigravity/brain/735997ed-ea46-4d95-82b0-567c512d653e/tabs-verification/one-piece-episodes-mobile.png)
- Overview Sequels (*Attack on Titan*): [aot-overview-next-seasons.png](file:///C:/Users/Abhay/.gemini/antigravity/brain/735997ed-ea46-4d95-82b0-567c512d653e/tabs-verification/aot-overview-next-seasons.png)
- Overview Sequels (*Sabikui Bisco*): [sabikui-bisco-overview.png](file:///C:/Users/Abhay/.gemini/antigravity/brain/735997ed-ea46-4d95-82b0-567c512d653e/tabs-verification/sabikui-bisco-overview.png)
- Movie Overview without Episodes tab (*Spirited Away*): [spirited-away-movie-overview.png](file:///C:/Users/Abhay/.gemini/antigravity/brain/735997ed-ea46-4d95-82b0-567c512d653e/tabs-verification/spirited-away-movie-overview.png)
- Desktop Overview (*Re:Zero*): [rezero-overview-desktop.png](file:///C:/Users/Abhay/.gemini/antigravity/brain/735997ed-ea46-4d95-82b0-567c512d653e/tabs-verification/rezero-overview-desktop.png)
- AniList Integration UI (*Profile Settings*): [profile-anilist-desktop.png](file:///C:/Users/Abhay/.gemini/antigravity/brain/735997ed-ea46-4d95-82b0-567c512d653e/tabs-verification/profile-anilist-desktop.png)
- Full Test Log: [verification_summary.json](file:///C:/Users/Abhay/.gemini/antigravity/brain/735997ed-ea46-4d95-82b0-567c512d653e/tabs-verification/verification_summary.json)

