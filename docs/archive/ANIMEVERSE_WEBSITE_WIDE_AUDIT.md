# AnimeVerse — Website-Wide Design Consistency & UX Audit

> **Audit Type:** Strictly Read-Only Architecture, Visual Consistency & Responsive UX Audit  
> **Evaluation Date:** November 12, 2026  
> **Target System:** The Classic Anime Editorial Archive (`DESIGN.md`, `PRODUCT.md`, `.impeccable/design.json`)  
> **Evaluation Viewports:** Desktop (1440 × 900), Tablet (768 × 1024), Mobile (390 × 844)  
> **Total Routes Inspected:** 23 user-facing and error routes  
> **Execution Status:** 69 live browser sessions executed via Headless Chrome CDP, 69 screenshots captured, automated DOM & style probes completed  

---

## 1. Executive Summary

A comprehensive, strictly read-only inspection of the AnimeVerse web application was conducted across all user-facing routes, components, stylesheets, and design tokens. The audit evaluated visual alignment with **The Classic Anime Editorial Archive** design system, responsive stability across three standard viewports, accessibility compliance (WCAG 2.1 AA), and data flow integrity.

### Overall Assessment
While the core homepage, anime detail dossier, and video watch experience demonstrate high visual refinement in the Warm Cream (`#f5f0e8`), Deep Espresso (`#0f0d0b`), and Muted Bronze (`#c29b68`) palette, the audit discovered **two critical responsive blowout defects**, **three high-priority accessibility and navigation omissions**, and several **residual legacy styling artifacts** (including hardcoded `Michroma` fonts, cyber-minimalist `///` prefixes, and stray backdrop blur classes).

### Key Audit Metrics Summary

| Category | Status | Verified Count / Metric |
|---|---|---|
| **User-Facing Routes Audited** | PASS | 23 routes tested across 3 viewports (69 total evaluations) |
| **Horizontal Page Overflow Defects** | **FAIL** | 4 routes exhibit horizontal scrolling (`/anime/21`, `/explore`, `/anime/16498`, `/anime/199`) |
| **Max Horizontal Overflow Defect** | **CRITICAL** | `+1,210px` on `/anime/21` mobile (390px) & `+168px` on desktop (1440px) |
| **Document Outline & `<h1>` Compliance** | **HIGH DEFECT** | 3 pages lack an `<h1>` heading (`/anime`, `/search`, `/library`) |
| **Semantic `<main>` Landmarks** | **MEDIUM DEFECT** | 2 pages lack a `<main>` container (`/` homepage and fallback 404) |
| **Custom 404 Not Found Page** | **HIGH DEFECT** | Missing (`app/not-found.tsx` does not exist; renders unstyled Next.js default) |
| **Legacy Font Contamination** | **HIGH DEFECT** | `Michroma` font is still imported and active on `.hero h1` & `.schedule-day-number` |
| **Legacy Cyberpunk Markers** | **LOW DEFECT** | `///` slashes remain in Auth, Browse, and Error boundaries |
| **Stray Color Contamination** | **LOW DEFECT** | 1 purple accent (`text-purple-400` in profile); zero cyan leaks detected |

---

## 2. Route-by-Route Visual Assessment

Each route was inspected under headless Chrome with runtime DOM evaluation and visual screenshots at 1440 × 900, 768 × 1024, and 390 × 844.

```
┌───────────────────────────────────────┬────────────┬───────────┬──────────┬──────────────┐
│ Route / View                          │ Path       │ Desktop   │ Tablet   │ Mobile 390px │
├───────────────────────────────────────┼────────────┼───────────┼──────────┼──────────────┤
│ 1. Homepage                           │ /          │ Clean     │ Clean    │ Clean        │
│ 2. Anime Hub                          │ /anime     │ Clean     │ Clean    │ Clean        │
│ 3. Browse Catalog                     │ /browse    │ Clean     │ Clean    │ Clean        │
│ 4. Explore Portal                     │ /explore   │ Clean     │ Clean    │ OVERFLOW +67 │
│ 5. Search                             │ /search    │ Clean     │ Clean    │ Clean        │
│ 6. Weekly Schedule                    │ /schedule  │ Clean     │ Clean    │ Clean        │
│ 7. Genre Catalog (Action)             │ /genre/Act │ Clean     │ Clean    │ Clean        │
│ 8. Detail (One Piece, 1180 eps)       │ /anime/21  │ OF +168px │ OF +840px│ OF +1210px   │
│ 9. Detail (Attack on Titan, multi-s)  │ /anime/164 │ Clean     │ Clean    │ OF +6px      │
│ 10. Detail (Spirited Away, movie)     │ /anime/199 │ Clean     │ Clean    │ OF +12px     │
│ 11. Anime Watch / Player              │ /anime/21/w│ Clean     │ Clean    │ Clean        │
│ 12. Library (Redirect)                │ /library   │ Clean     │ Clean    │ Clean        │
│ 13. Profile Overview                  │ /profile   │ Clean     │ Clean    │ Clean        │
│ 14. Profile My List                   │ /profile/m │ Clean     │ Clean    │ Clean        │
│ 15. Profile Continue Watching         │ /profile/c │ Clean     │ Clean    │ Clean        │
│ 16. Profile Recently Watched          │ /profile/r │ Clean     │ Clean    │ Clean        │
│ 17. Profile Favorites                 │ /profile/f │ Clean     │ Clean    │ Clean        │
│ 18. Profile Watch History             │ /profile/w │ Clean     │ Clean    │ Clean        │
│ 19. Profile Account Settings          │ /profile/a │ Clean     │ Clean    │ Clean        │
│ 20. Profile Preferences               │ /profile/s │ Clean     │ Clean    │ Clean        │
│ 21. Profile AniList Sync              │ /profile/a │ Clean     │ Clean    │ Clean        │
│ 22. Authentication                    │ /auth      │ Clean     │ Clean    │ Clean        │
│ 23. 404 Not Found                     │ /404       │ No Theme  │ No Theme │ No Theme     │
└───────────────────────────────────────┴────────────┴───────────┴──────────┴──────────────┘
```

### Detailed Route Findings

#### 1. Homepage (`/`)
- **Visual Design**: Complies with the Classic Anime Editorial Archive. Deep Espresso background (`#0f0d0b`), clean warm typography, ratings timeline spline curves render crisply with zero neon glow.
- **Defects**:
  - Lacks a `<main>` landmark element. Uses `<header>` and naked `<section>` elements within a root `<div>`.
  - The hero section uses `font-family: Michroma` in `app/globals.css:4443` (`.hero h1`), conflicting with `DESIGN.md` (which prescribes `Manrope, sans-serif`).

#### 2. Anime Hub (`/anime`)
- **Visual Design**: Rich editorial dashboard with carousel hero, category pills, horizontal anime rails, and the interactive Catmull-Rom historical ratings timeline.
- **Defects**:
  - When the featured hero anime provides a logo image (e.g. SVG/PNG in `activeAnime.logo`), `AnimeHero.tsx` renders `<Image>` without rendering an `<h1>`. The entire page is left with **zero `<h1>` headings**.
  - During loading (`total === 0`), `AnimeHero` displays `<div className="anime-hero-error">Loading...</div>` without an accessible heading structure.

#### 3. Browse Catalog (`/browse`)
- **Visual Design**: Excellent grid structure, responsive card scaling, robust facet dropdowns (Format, Status, Season, Year, Genre), and debounced URL search.
- **Defects**:
  - The section eyebrow in `app/browse/page.tsx:248` renders legacy cyberpunk triple slashes: `/// DISCOVER` and `/// 18+`.

#### 4. Explore Portal (`/explore`)
- **Visual Design**: Immersive 4-card hub (Watch Anime, Read Manga, Movies, Anime AI) with subtle bronze drift gradients.
- **Defects**:
  - **CRITICAL OVERFLOW ON MOBILE (390px)**: The page scroll width is 457px (+67px overflow). Caused by `globals.css` where `.explore-page` sets `overflow: visible` on mobile media queries, while child `.explore-page-glow` uses `inset: -20%`, causing the blurred gradient element to protrude 67px past the right edge.

#### 5. Search (`/search`)
- **Visual Design**: Focused full-page search with real-time debounced query results, total counter, and grid display.
- **Defects**:
  - Missing `<h1>` heading. The page opens directly with `.search-page-toggle` and `.search-page-bar`. Screen readers announce no primary heading.
  - "Ask AI" mode is an inert placeholder button with no functional backend.

#### 6. Weekly Schedule (`/schedule`)
- **Visual Design**: Week-by-week calendar with live countdown clocks, airing status chips, and daily grid breakdown.
- **Defects**:
  - `.schedule-day-number` uses `font-family: Michroma` (`globals.css:4458`) instead of `JetBrains Mono` or `Manrope`.
  - Date countdown labels refresh every second; requires memoization verification to avoid unnecessary layout recalculations.

#### 7. Genre Catalog (`/genre/[genre]`)
- **Visual Design**: Clean editorial catalog with multi-genre selector pills, active facet tags, and pagination controls.
- **Defects**:
  - Pagination buttons lack explicit `aria-label`s for screen reader announcements of current vs target pages.

#### 8. Anime Detail — One Piece (`/anime/21`)
- **Visual Design**: The 5-section dossier (Overview, Episodes, Characters, Archive, Related) displays full editorial depth.
- **Defects**:
  - **CRITICAL LAYOUT OVERFLOW**:
    - Desktop (1440px): `scrollWidth = 1,608px` (**+168px overflow**).
    - Tablet (768px): `scrollWidth = 1,608px` (**+840px overflow**).
    - Mobile (390px): `scrollWidth = 1,600px` (**+1,210px overflow**).
    - **Root Cause**: In `AnimeDetailEpisodesTab.tsx:226`, `<div className="anime-episode-controls-right">` contains `<div className="anime-episode-ranges">` with 24 episode range buttons (1–50, 51–100, ..., 1151–1180). Because flex child `.anime-episode-controls-right` lacks `min-width: 0` and `max-width: 100%`, it does not shrink, expanding to 1,567px and blowing out the entire page body on all viewports!

#### 9. Anime Detail — Attack on Titan (`/anime/16498`)
- **Visual Design**: 4 unified franchise seasons correctly indexed in Overview dossier and Episode Explorer.
- **Defects**:
  - Minor 6px mobile overflow on 390px viewport (`scrollWidth = 396px`). The installment quick navigation header (`Prev: Season 2 (12 eps)` and `Next: Season 3 Part 2 (10 eps)`) does not wrap on extra narrow viewports.

#### 10. Anime Detail — Spirited Away Movie (`/anime/199`)
- **Visual Design**: Single-film presentation cleanly hides the episode tab and displays "Watch Film" CTA.
- **Defects**:
  - Minor 12px mobile overflow on 390px viewport (`scrollWidth = 402px`). Related media horizontal card rail extends slightly past mobile container boundaries.

#### 11. Anime Watch / Player (`/anime/21/watch`)
- **Visual Design**: 2-column desktop layout with sticky episode sidebar, seamless fallback to single-column mobile stack.
- **Defects**:
  - Video player overlay and settings dropdowns retain `backdrop-blur-md` and `backdrop-blur-xl` classes (`AnimeVerseVideoPlayer.tsx:784, 909, 919`), bypassing the flat editorial rule (`--glass-dark-blur: 0px`).

#### 12. Profile & Subsections (`/profile/*`)
- **Visual Design**: Cohesive sub-navigation bar across all 8 subpages (Account, Continue Watching, My List, Recently Watched, Favorites, Watch History, Settings, AniList).
- **Defects**:
  - Stray purple accent in `app/profile/page.tsx:575`: `<Sparkles size={16} className="text-purple-400" />` instead of bronze `#c29b68`.
  - Notifications tab in `ProfileNav.tsx:61` is a dead anchor (`href="#notifications"`, `onClick: (e) => e.preventDefault()`).
  - Card remove buttons in Continue Watching and Favorites use `backdrop-blur-md` inline classes.

#### 13. Authentication (`/auth`)
- **Visual Design**: Centered editorial auth shell with tab toggle between Sign In and Sign Up.
- **Defects**:
  - Eyebrow text in `app/auth/AuthExperience.tsx:54` uses legacy cyberpunk marker: `{"/// ANIMEVERSE ACCESS"}`.

#### 14. 404 / Error State (`/non-existent-page-404`)
- **Visual Design**: **Completely unstyled**.
- **Defects**:
  - `app/not-found.tsx` does not exist. Users navigating to a non-existent URL or broken link receive the default Next.js black minimal 404 screen (`404 This page could not be found.`). There is no AnimeVerse navbar, no editorial styling, no home link, and no `<main>` landmark.
  - `app/global-error.tsx` uses hardcoded inline styles `#000` and `#fff` instead of `#0f0d0b` and `#f5f0e8`.
  - `app/components/ErrorScreen.tsx:35` displays `{"/// ERROR"}` and sets body copy in `font-mono`.

---

## 3. Responsive Issues with Exact Viewport Measurements

Automated DOM inspection evaluated the page bounding box against window dimensions across all viewports.

### Measured Overflow Table

| Route | Viewport | Window Width | Document Scroll Width | Overflow (px) | Offending Element(s) |
|---|---|---|---|---|---|
| **One Piece (`/anime/21`)** | Mobile (390×844) | 390px | **1,600px** | **+1,210px** | `.anime-episode-controls-right` (w: 1567px), `.anime-episode-ranges` |
| **One Piece (`/anime/21`)** | Tablet (768×1024) | 768px | **1,608px** | **+840px** | `.anime-episode-controls-right` (w: 1567px) |
| **One Piece (`/anime/21`)** | Desktop (1440×900) | 1440px | **1,608px** | **+168px** | `.anime-episode-controls-right` (w: 1567px) |
| **Explore Portal (`/explore`)** | Mobile (390×844) | 390px | **457px** | **+67px** | `.explore-page-glow` (w: 548px, right: 459px; `inset: -20%`) |
| **Spirited Away (`/anime/199`)** | Mobile (390×844) | 390px | **402px** | **+12px** | Related media card carousel right border padding |
| **Attack on Titan (`/anime/16498`)** | Mobile (390×844) | 390px | **396px** | **+6px** | `.anime-season-strip-header` quick-nav buttons (`Prev/Next`) |

### Technical Analysis of the One Piece Layout Blowout

```
┌────────────────────────────────────────────────────────────────────────┐
│ .anime-episode-toolbar (flex container, width: 100%)                   │
│  ┌───────────────────────┐  ┌────────────────────────────────────────┐ │
│  │ .anime-episode-search │  │ .anime-episode-controls-right          │ │
│  │ (flex: 1)             │  │ (flex child, default min-width: auto!) │ │
│  └───────────────────────┘  │  ┌───────────────────────────────────┐ │ │
│                             │  │ .anime-episode-ranges             │ │ │
│                             │  │ [1-50][51-100]...[1151-1180]      │ │ │
│                             │  │ (24 buttons = 1,567px wide!)      │ │ │
│                             │  └───────────────────────────────────┘ │ │
│                             └────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────┘
  ▲ RESULT: .anime-episode-controls-right expands to 1,567px wide.
    Because it has no `min-width: 0` or `max-width: 100%`, CSS Flexbox
    treats its content width as minimum size, blowing out the page to 1,608px!
```

---

## 4. Design-System Inconsistencies

Comparison against `DESIGN.md` and `.impeccable/design.json`:

### 1. Legacy Font Import & Application (`Michroma`)
- **Rule**: `DESIGN.md` strictly specifies `Manrope` for display and body, and `JetBrains Mono` for technical labels. "No Michroma or futuristic tech fonts."
- **Violation**: 
  - `app/globals.css:1`: Michroma is imported in Google Fonts (`family=Michroma`).
  - `app/globals.css:4443`: `.hero h1 { font-family: "Michroma", sans-serif; }`
  - `app/globals.css:4458`: `.schedule-day-number { font-family: "Michroma", sans-serif; }`

### 2. Residual Cyberpunk Technical Slashes (`///`)
- **Rule**: `DESIGN.md` requires editorial eyebrow markers (small uppercase tracking, e.g. `ANIME ARCHIVE`, `RELEASE CALENDAR`). Decorative slashes and terminal prompts belong to the retired cyberpunk theme.
- **Violations**:
  - `app/auth/AuthExperience.tsx:54`: `<span className="auth-eyebrow">{"/// ANIMEVERSE ACCESS"}</span>`
  - `app/browse/page.tsx:248`: `<span className="anime-browse-label">{isAdult ? "/// 18+" : "/// DISCOVER"}</span>`
  - `app/components/ErrorScreen.tsx:35`: `<p className="... text-[#c29b68]">{"/// ERROR"}</p>`

### 3. Stray Purple Color Accent
- **Rule**: Accent palette is strictly Muted Bronze (`#c29b68`) and Warm Gold (`#d4a373`).
- **Violation**:
  - `app/profile/page.tsx:575`: `<Sparkles size={16} className="text-purple-400" />`

### 4. Stray Glassmorphism & Backdrop Blurs
- **Rule**: Pure flat editorial surfaces with `--glass-dark-blur: 0px`. Zero heavy frosted glass.
- **Violations**:
  - `app/components/AnimeVerseVideoPlayer.tsx:784, 909, 919`: `backdrop-blur-xl`, `backdrop-blur-md`
  - `app/components/VideoPlayer.tsx:415, 532, 542, 555, 565`: `backdrop-blur-md`
  - `app/components/ProviderModal.tsx:118`: `backdrop-blur-md`
  - `app/components/ui/CarouselNavButton.tsx:50`: `backdrop-blur-md`
  - `app/profile/continue-watching/page.tsx:207, 222, 236`: `backdrop-blur-md`
  - `app/profile/favorites/page.tsx:157, 170`: `backdrop-blur-md`
  - `app/profile/recently-watched/page.tsx:232, 244, 254`: `backdrop-blur-md`

### 5. Residual Decorative Glow Shadows
- **Rule**: Zero decorative glows or box shadows. Crisp 1px borders (`#2e2720`) only.
- **Violations**:
  - `app/globals.css:4464`: `box-shadow: 0 30px 100px rgba(0, 0, 0, 0.85), 0 0 30px rgba(194, 155, 104, 0.12)...`
  - `app/globals.css:5194`: `box-shadow: 0 20px 50px rgba(0, 0, 0, 0.8), 0 0 20px rgba(194, 155, 104, 0.1)...`

---

## 5. UX and Accessibility Findings

### 1. Semantic Landmarks & Document Outline
- **Missing `<main>` Landmarks**:
  - `app/page.tsx`: Uses `<header>` and direct `<section>` tags inside a `<div>`. Screen readers cannot jump directly to the primary page landmark via shortcut keys (e.g. NVDA `D` or VoiceOver rotor).
  - Next.js default 404 lacks `<main>` entirely.
- **Missing `<h1>` Structure**:
  - `app/anime/page.tsx`: When `AnimeHero` renders a logo graphic (`activeAnime.logo`), it completely omits `<h1 className="font-extrabold">{activeAnime.title}</h1>`. Assistive technologies encounter zero level-1 headings on the central streaming hub.
  - `app/search/page.tsx`: Does not contain any `<h1>`. Opens directly with interactive toggle buttons and search input.

### 2. Missing Custom 404 Experience
- There is no `app/not-found.tsx` in the App Router structure.
- When users encounter an expired link, invalid anime ID (e.g. `/anime/invalid`), or deleted route, Next.js displays the unstyled framework fallback.
- **UX Impact**: Broken immersion, no site navigation dock, no search recovery, and no link back to the anime archive.

### 3. Missing or Incomplete Interactive States
- **Ask AI Mode on Search**:
  - Toggling between "Search" and "Ask AI" in `app/search/page.tsx` renders a disabled submit button with an unannounced hint: *"AI chat is not available yet — switch to Search to find anime."*
  - **UX Recommendation**: Either clearly badge this tab as `(Upcoming)` or hide the toggle until the AI backend is deployed.
- **Notifications Tab on Profile**:
  - In `app/profile/ProfileNav.tsx:61`, the "Notifications" tab has `href="#notifications"` and `e.preventDefault()`. It acts as an unresponsive dead-click.

### 4. Button & Link Accessibility
- `AnimeHub` mobile viewport contains 1 button lacking an accessible name or text.
- Carousel next/prev buttons across Rails and Timeline correctly implement `aria-label="Scroll left"` and `aria-label="Scroll right"`.

---

## 6. Functional Defects Discovered

1. **One Piece Episode Range Viewport Distortion**:
   Navigating to `/anime/21` on any device (including desktop laptops) causes horizontal scrollbars to appear. On mobile screens, the page width stretches 4× wider than the physical device screen, breaking touch gestures and causing erratic panning.
2. **Explore Portal Glow Bleed**:
   Navigating to `/explore` on a mobile device triggers horizontal scrolling of +67px due to the unbounded drift glow.
3. **Dead-End 404 Pages**:
   Non-existent URLs strand users on a black screen without the navigation bar or home link.

---

## 7. Severity Classification

### Critical Severity (Must fix immediately — functional/layout breaking)
1. **DEF-01**: One Piece (`/anime/21`) horizontal page blowout across all viewports (+1,210px mobile, +840px tablet, +168px desktop) caused by unconstrained `.anime-episode-controls-right` flex container.
2. **DEF-02**: Explore page (`/explore`) mobile horizontal overflow (+67px) caused by `.explore-page { overflow: visible }` with `.explore-page-glow { inset: -20% }`.

### High Severity (Accessibility, brand compliance & navigation failures)
3. **DEF-03**: Missing `app/not-found.tsx` error state leaving users stranded on unstyled Next.js default screen.
4. **DEF-04**: Missing `<h1>` on Anime Hub (`/anime`) when featured hero anime provides a logo image.
5. **DEF-05**: Missing `<h1>` on Search (`/search`).
6. **DEF-06**: Active usage of deprecated `Michroma` font in `globals.css` on `.hero h1` and `.schedule-day-number`.

### Medium Severity (UX polish & layout cleanup)
7. **DEF-07**: Missing `<main>` landmark element on Homepage (`app/page.tsx`).
8. **DEF-08**: Mobile overflow on Attack on Titan (`/anime/16498`, +6px) due to un-wrapped installment quick-nav buttons in `.anime-season-strip-header`.
9. **DEF-09**: Mobile overflow on Spirited Away Movie (`/anime/199`, +12px) in related media carousel padding.
10. **DEF-10**: Residual decorative glow box-shadows in `globals.css` lines 4464 & 5194.

### Low Severity (Cosmetic & typography consistency)
11. **DEF-11**: Legacy cyberpunk `///` eyebrow slashes in Auth (`app/auth/AuthExperience.tsx:54`), Browse (`app/browse/page.tsx:248`), and Error boundary (`app/components/ErrorScreen.tsx:35`).
12. **DEF-12**: Stray `text-purple-400` accent in `app/profile/page.tsx:575`.
13. **DEF-13**: Residual `backdrop-blur-md` and `backdrop-blur-xl` classes in video player, modals, and profile cards.
14. **DEF-14**: Dead placeholder tab "Notifications" in `app/profile/ProfileNav.tsx:61`.

---

## 8. Exact Affected Files and Components

```
┌─────────────────────────────────────────────────────────────┬──────────────────────────────────────────────────┐
│ File Path                                                   │ Issues / Violations                              │
├─────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────┤
│ app/globals.css                                             │ Michroma font import (L1) & usage (L4443, L4458) │
│                                                             │ .anime-episode-controls-right missing min-w:0    │
│                                                             │ .explore-page mobile overflow: visible (L3350)   │
│                                                             │ Residual bronze glow box-shadows (L4464, L5194)  │
│                                                             │ .anime-verse background #000 (L99)               │
├─────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────┤
│ app/components/AnimeHero.tsx                                │ Missing <h1> when activeAnime.logo exists (L336) │
│                                                             │ Missing <h1> during initial loading state (L182) │
├─────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────┤
│ app/search/page.tsx                                         │ Completely missing <h1> landmark                 │
│                                                             │ Inert "Ask AI" mode without explanatory status   │
├─────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────┤
│ app/page.tsx                                                │ Missing <main> semantic landmark wrapper         │
│                                                             │ Stray backdrop-blur-md on header & container     │
├─────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────┤
│ app/auth/AuthExperience.tsx                                 │ Legacy cyberpunk "/// ANIMEVERSE ACCESS" (L54)   │
├─────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────┤
│ app/browse/page.tsx                                         │ Legacy cyberpunk "/// DISCOVER" / "/// 18+" (L248)│
├─────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────┤
│ app/components/ErrorScreen.tsx                              │ Legacy cyberpunk "/// ERROR" (L35)               │
│                                                             │ Body text set in JetBrains Mono rather than font │
├─────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────┤
│ app/global-error.tsx                                        │ Hardcoded #000 background and #fff text          │
├─────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────┤
│ app/not-found.tsx (MISSING FILE)                            │ Needs creation in Classic Anime Editorial style  │
├─────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────┤
│ app/profile/page.tsx                                        │ Stray text-purple-400 accent (L575)              │
│                                                             │ Stray backdrop-blur-md classes                   │
├─────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────┤
│ app/profile/ProfileNav.tsx                                  │ Dead-click Notifications tab (L61)               │
├─────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────┤
│ app/components/AnimeVerseVideoPlayer.tsx                    │ Stray backdrop-blur-md/xl classes (L784, 909)    │
├─────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────┤
│ app/components/VideoPlayer.tsx                              │ Stray backdrop-blur-md classes (L415, 532, 542)  │
├─────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────┤
│ app/components/ProviderModal.tsx                            │ Stray backdrop-blur-md class (L118)              │
└─────────────────────────────────────────────────────────────┴──────────────────────────────────────────────────┘
```

---

## 9. Captured Audit Screenshots

All 69 screenshots were captured via Headless Chrome at actual rendered resolutions and saved to the audit directory:
`C:\Users\Abhay\.gemini\antigravity\brain\735997ed-ea46-4d95-82b0-567c512d653e\audit-assets\`

### Key Audit Evidence References

- **Homepage (Desktop 1440px)**: `audit-assets/home-desktop.png`  
  *Verified editorial layout, clean typography hierarchy, zero glow.*
- **Anime Hub (Desktop 1440px)**: `audit-assets/anime-hub-desktop.png`  
  *Clean fan-out carousel, timeline curve; missing `<h1>` when logo is shown.*
- **Explore Portal (Mobile 390px)**: `audit-assets/explore-mobile.png`  
  *Reveals +67px horizontal overflow on right edge from `.explore-page-glow`.*
- **One Piece Detail (Mobile 390px)**: `audit-assets/anime-detail-one-piece-mobile.png`  
  *Demonstrates severe +1,210px horizontal page expansion caused by the 24-button episode range bar.*
- **Attack on Titan Detail (Desktop 1440px)**: `audit-assets/anime-detail-aot-desktop.png`  
  *Unified 4-season clustering verified; split cours accurately navigable.*
- **Weekly Schedule (Desktop 1440px)**: `audit-assets/schedule-desktop.png`  
  *Live broadcast cards; reveals `Michroma` font on day numbers.*
- **Authentication (Desktop 1440px)**: `audit-assets/auth-desktop.png`  
  *Editorial auth shell; reveals `/// ANIMEVERSE ACCESS` eyebrow.*
- **404 Not Found (Desktop 1440px)**: `audit-assets/not-found-desktop.png`  
  *Demonstrates default unstyled Next.js error fallback.*

---

## 10. Prioritized Recommendations

1. **Immediate Layout Containment**:
   Add `min-width: 0; max-width: 100%;` to `.anime-episode-controls-right` in `app/globals.css`, ensuring `.anime-episode-ranges` scrolls horizontally within its pill bar without forcing the parent flex row to expand.
2. **Mobile Overflow Containment on Explore**:
   Ensure `.explore-page` maintains `overflow: hidden` on mobile viewports so its background drift glow cannot cause page blowout.
3. **Establish Editorial 404 Page**:
   Create `app/not-found.tsx` wrapped in `AnimeNavbar` with the standard Warm Cream/Deep Espresso editorial styling, search shortcut, and return CTA.
4. **Accessible Heading Structure**:
   Update `AnimeHero.tsx` to always render a visually hidden `<h1>` (or include the title text inside the logo container as an accessible `<h1>`) when a logo graphic is active. Add an editorial `<h1>SEARCH CATALOG</h1>` to `app/search/page.tsx`.
5. **Purge Michroma & Legacy Cyberpunk Tokens**:
   Remove `Michroma` from Google Fonts and update `.hero h1` and `.schedule-day-number` to `Manrope` / `JetBrains Mono`. Replace `///` prefixes with editorial uppercase tracking.

---

## 11. Proposed Implementation Roadmap

To resolve all confirmed findings safely and incrementally without regressions, work should be executed across **four independently testable phases**:

### Phase 1 — Critical Responsive Layout Containment (DEF-01, DEF-02, DEF-08, DEF-09)
- **Scope**:
  - Update `.anime-episode-controls-right` in `app/globals.css` with `min-width: 0; max-width: 100%;` so episode range pill bars scroll internally.
  - Fix `.explore-page` in `app/globals.css` on mobile media queries to enforce `overflow-x: hidden`.
  - Fix `.anime-season-strip-header` in `AnimeDetailEpisodesTab.tsx` with flex-wrapping for mobile quick-nav buttons.
  - Contain movie related carousel horizontal padding in `AnimeDetailRelatedSection.tsx`.
- **Verification**: Run CDP overflow probe on `/anime/21`, `/explore`, `/anime/16498`, and `/anime/199` across 1440px, 768px, and 390px. Verify 0px overflow on all viewports.

### Phase 2 — Accessibility & Landmark Structure (DEF-03, DEF-04, DEF-05, DEF-07)
- **Scope**:
  - Create `app/not-found.tsx` with editorial archive styling, brand header, search bar, and home CTA.
  - In `app/components/AnimeHero.tsx`, ensure `activeAnime.title` is always exposed in an `<h1>` (e.g. `<h1 className={activeAnime.logo ? "sr-only" : "font-extrabold"}>`).
  - In `app/search/page.tsx`, add an editorial header with `<h1>SEARCH CATALOG</h1>`.
  - In `app/page.tsx`, wrap main content sections in `<main className="site-main">`.
- **Verification**: Re-evaluate DOM headings and semantic landmarks across all pages. Confirm 1 `<h1>` per page and `<main>` on all routes.

### Phase 3 — Typography & Design System Purge (DEF-06, DEF-10, DEF-11, DEF-12)
- **Scope**:
  - In `app/globals.css`, remove `family=Michroma` from the `@import` URL.
  - Change `.hero h1` and `.schedule-day-number` to use `var(--font-display, "Manrope", sans-serif)` and `var(--font-mono, "JetBrains Mono", monospace)`.
  - Replace `/// ANIMEVERSE ACCESS`, `/// DISCOVER`, and `/// ERROR` with clean editorial labels (`ANIMEVERSE ACCESS`, `CATALOG DISCOVERY`, `APPLICATION ERROR`).
  - In `app/profile/page.tsx:575`, change `text-purple-400` to `text-[#c29b68]`.
  - Remove residual bronze box-shadow glows in `globals.css` lines 4464 & 5194.
- **Verification**: Run token scanner and CSS grep to confirm 0 occurrences of `Michroma`, 0 occurrences of `///`, and 0 purple utility classes.

### Phase 4 — UX Refinements & Backdrop Blur Cleanup (DEF-13, DEF-14)
- **Scope**:
  - In `app/profile/ProfileNav.tsx`, remove dead-click behavior from Notifications or display an informative tooltip modal.
  - Replace lingering `backdrop-blur-md/xl` classes in `VideoPlayer.tsx`, `AnimeVerseVideoPlayer.tsx`, `ProviderModal.tsx`, and profile action cards with pure flat editorial opacity backgrounds (`bg-[#171411]/95`).
  - Update `app/global-error.tsx` fallback colors to `#0f0d0b` and `#f5f0e8`.
- **Verification**: Full Next.js production build (`npm run build`), TypeScript typecheck (`npx tsc --noEmit`), and ESLint (`npm run lint`).

---

> [!IMPORTANT]
> **Strict Read-Only Notice**: This audit report represents an observational assessment. As instructed, no modifications have been made to application code or stylesheets. Execution of the proposed roadmap is pending user authorization.
