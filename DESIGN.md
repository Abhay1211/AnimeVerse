---
name: AnimeVerse
description: The Classic Anime Editorial Archive — a timeless, refined anime discovery experience inspired by premium editorial magazines and classic Japanese publication design.
colors:
  primary: "#c29b68"
  primary-hover: "#d4a373"
  neutral-bg: "#0f0d0b"
  neutral-surface: "#171411"
  neutral-card: "#1e1a16"
  neutral-border: "#2e2720"
  neutral-border-subtle: "#231e19"
  text-primary: "#f5f0e8"
  text-muted: "#a89f91"
  text-faint: "#6e665b"
  accent-gold: "#d4a373"
typography:
  display:
    fontFamily: "Manrope, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Manrope, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Manrope, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0em"
  body:
    fontFamily: "Manrope, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "JetBrains Mono, monospace"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0.12em"
rounded:
  none: "0px"
  xs: "2px"
  sm: "4px"
  md: "6px"
  lg: "8px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.neutral-bg}"
    rounded: "{rounded.sm}"
    padding: "8px 18px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
  card-default:
    backgroundColor: "{colors.neutral-card}"
    rounded: "{rounded.md}"
    padding: "16px"
---

# Design System: AnimeVerse

## Overview

**Creative North Star: "The Classic Anime Editorial Archive"**

AnimeVerse's design system is inspired by high-end Japanese anime publications, exhibition monographs, and refined cultural periodicals. It rejects the hyper-saturated, noisy patterns common in modern anime streaming sites in favor of understated elegance, editorial poise, and structural clarity. The interface acts as a quiet, respectful curator: anime key art, cinematography, and typography lead the experience, while navigation and utility controls recede into balanced margins.

The visual atmosphere balances a deep espresso base with warm cream typography and muted bronze highlights. Whitespace is intentional and rhythmic, providing breathing room for cover artwork and thoughtful metadata. The experience prioritizes warmth, readability, and visual harmony over artificial techno-futurism.

**Key Characteristics:**
- **Warm Architectural Tone**: Earthy dark espresso and ink foundations replace cold synthetic blacks.
- **Pure Flat Surfaces**: Depth is structured through crisp 1px borders and tonal canvas tiers without simulated shadows.
- **Editorial Typography**: Clear hierarchy pairing humanistic body sans (`Manrope`) with restrained monospace indexing (`JetBrains Mono`).
- **Tactile Restraint**: Discrete 150–200ms transitions, understated borders, and zero decorative visual slop.

## Colors

The palette embraces an "Earthy Sepia & Ink" character, anchoring visual attention to warm cream typography and rich anime key visual art.

### Primary
- **Muted Bronze** (`#c29b68`): Used selectively for high-priority interactive states, active filter chips, progress indicators, and primary action buttons.
- **Warm Bronze Hover** (`#d4a373`): Subtle lift color for focused or hovered primary elements.

### Neutral
- **Deep Espresso Ground** (`#0f0d0b`): The canonical page background; warm, dark, and natural without cold blue tinting.
- **Surface Tier 1** (`#171411`): Secondary container surfaces, toolbars, and section wrappers.
- **Card Tier 2** (`#1e1a16`): Interactive cards, dropdown menus, and list item containers.
- **Warm Cream** (`#f5f0e8`): Primary heading and title typography, offering high contrast with soft organic warmth.
- **Muted Sand** (`#a89f91`): Body copy, secondary metadata, and inactive navigation labels.
- **Faint Ash** (`#6e665b`): Tertiary labels, timestamps, and subtle decorative indices.
- **Crisp Divider Border** (`#2e2720`): 1px structural dividing rules, component outlines, and grid boundaries.
- **Subtle Rule** (`#231e19`): Internal row borders and subtle cell separators.

### Named Rules
**The Editorial Restraint Rule.** Bronze accents are restricted to key focal points (active filters, primary CTA, rating highlight). When everything glows, nothing is important. The ink and cream palette does the heavy lifting.

## Typography

**Display & Body Font:** `Manrope, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`  
**Editorial / Meta Font:** `JetBrains Mono, "SFMono-Regular", Menlo, monospace`  

**Character:** Humanist, geometric precision meets clean publication readability. `Manrope` provides modern editorial clarity, while `JetBrains Mono` brings structured indexation and technical catalog poise.

### Hierarchy
- **Display** (`700`, `clamp(2rem, 3.5vw, 3rem)`, `1.15`): Hero titles and major section anchors (`letter-spacing: -0.02em`).
- **Headline** (`700`, `1.5rem to 1.85rem`, `1.25`): Section headers (`letter-spacing: -0.01em`).
- **Title** (`600`, `1.05rem to 1.15rem`, `1.35`): Anime card titles and dialog headings.
- **Body** (`400`, `0.9375rem`, `1.6`): Synopsis copy, descriptive text, and cast lists (`max-width: 68ch`).
- **Label / Index** (`600`, `0.6875rem`, `1.4`, uppercase): Format badges, year indicators, category tags (`letter-spacing: 0.12em`).

### Named Rules
**The Strict Hierarchy Rule.** Section headers never exceed `1.85rem` inside content sections. Hierarchy is communicated through weight, case, and spacing rather than oversized type scale.

## Layout

### Spatial Model & Grid
- **Max Width**: `1440px` centered on wide viewports with automatic margin centering.
- **Gutters**: `clamp(16px, 3.2vw, 40px)` horizontal padding across all major section containers.
- **Vertical Rhythm**: `clamp(24px, 3.5vw, 48px)` container spacing, maintaining structured editorial cadence.
- **Poster Grid**: Responsive auto-filling grids (`repeat(auto-fill, minmax(180px, 1fr))` for poster collections, and `1fr` compact vertical stacks for timeline lists).

### Canonical Homepage Section Hierarchy
The AnimeVerse homepage follows a curated, purposeful narrative progression:
1. **Hero Section (`<AnimeHero />`)**: 7-card interactive fan carousel, full-width backdrop fallback, and title logo.
2. **Search Bar (`<AnimeSearch />`)**: Dedicated search input with technical command query prefix (`/// QUERY >>>`) and AI modal trigger.
3. **Category Scroller (`<AnimeCategories />`)**: Horizontal command pills (`CMD_01 ACTION`, etc.) for quick catalog filtering.
4. **Main Discovery Catalog (`.anime-catalog`)**:
   - **Latest Releases (`<LatestEpisodes />`)**: Compact 3-across episode cards with stream provider badges.
   - **Primary Catalog Rows (`<AnimeRow />` × 5)**: `TOP AIRING`, `MOST POPULAR`, `MOST FAVORITE`, `RECENTLY ADDED`, and `TOP UPCOMING`.
5. **Top 10 Rankings (`<TopTen />`)**: 3-period tabbed leaderboard (`DAY`, `WEEK`, `MONTH`) with ranked background artwork and format tags.
6. **Genre Selector Directory (`<AnimeGenresSection />`)**: Full-width interactive directory with multi-tag toggles, selection pill, and direct `/browse?genres=...` integration.
7. **Ratings Timeline Section (`<RatingsTimeline />`)**: Dual-curve community rating visualization (`AVG SCORE` & `YEAR BEST`) with year-node inspection and dynamically revealed title collections.

## Elevation & Depth

**Philosophy: Pure Flat Editorial.**  
AnimeVerse rejects floating drop shadows, neon underglows, and pseudo-3D elevation. Surfaces are completely flat at rest. Depth is communicated strictly through:
1. **Tonal Tiering**: Background Ground (`#0f0d0b`) → Section Container (`#171411`) → Card Surface (`#1e1a16`).
2. **1px Crisp Borders**: `#2e2720` borders cleanly delimit containers without visual fuzziness.
3. **Contrast & Framing**: High-contrast poster artwork set against matte espresso foundations.

### Named Rules
**The Zero-Shadow Rule.** Box-shadows are prohibited on cards, buttons, and headers. Floating utility docks (such as bottom navigation and back-to-top tab) use a crisp 1px border and a subtle solid edge outline rather than diffuse blur clouds.

## Shapes

- **Border Radius**: Restrained and functional:
  - `0px`: Editorial dividers, full-width sections.
  - `2px` to `4px`: Badges, genre chips, buttons, small thumbnails.
  - `4px` to `6px`: Media cards, modal dialogs, and timeline containers.
- **Borders**: Uniform `1px solid #2e2720` framing interactive elements.
- **Form Language**: Sharp rectangular discipline with micro-radii to soften mechanical harshness.

## Components & Image Architecture

### Image Optimization Standards
All visual media across AnimeVerse is standardized on Next.js `<Image>` with explicit loading strategies to guarantee 0 Cumulative Layout Shift (CLS) and optimal Largest Contentful Paint (LCP):
- **Catalog Cards (`AnimeCard`)**: Parent `.anime-card-image` uses `aspect-ratio: 16 / 10; overflow: hidden; background: #0f0d0b;`. Uses `<Image fill>` with responsive `sizes="(min-width: 1600px) 210px, (max-width: 640px) 155px, 195px"` and `loading="lazy"`.
- **Top 10 Cards (`TopTen`)**: Parent `.top-ten-card` uses reserved height `78px` with `overflow: hidden; background: #1e1a16;`. Uses `<Image fill>` with `sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"` and `loading="lazy"`.
- **Cast, Staff & Related Media**: Explicit fixed width and height dimensions (`56×56px` circular avatar, `96×128px` rectangular relation poster) with `loading="lazy"`.
- **Hero Title Logo**: Rendered with `<Image width={280} height={84} loading="eager" decoding="async" />`. Non-LCP candidate; does not inject premature preload links into `<head>`.
- **Remote Artwork Whitelist**: Configured in `next.config.ts` (`s4.anilist.co`, `image.tmdb.org`, `artworks.thetvdb.com`, `thetvdb.com`, `cdn.myanimelist.net`, `lh3.googleusercontent.com`).

### Buttons
- **Shape**: Subtle radius (`4px`), `1px solid`.
- **Primary**: Solid warm bronze background (`#c29b68`), dark espresso text (`#0f0d0b`), font-weight 700.
- **Secondary / Ghost**: Transparent background, 1px border (`#2e2720`), warm cream text (`#f5f0e8`).
- **Hover**: 150ms background shift (`#d4a373`) without scaling or bouncing.

### Chips & Genre Tags
- **Style**: Compact rectangular tags, `height: 36px`, `padding: 0 12px`, border `1px solid #2e2720`.
- **State**: Unselected (`background: #171411`, `color: #a89f91`); Selected (`background: #2e2720`, `color: #f5f0e8`, `border-color: #c29b68`).

### Anime Cards
- **Corner Style**: `4px` radius.
- **Background**: `#171411` with `1px solid #2e2720`.
- **Poster Ratio**: 16:10 aspect ratio container, `object-fit: cover`.
- **Hover**: Crisp border illumination (`#c29b68`) and immediate title highlight.

### Compact List Items
- **Layout**: Horizontal row (`height: ~86px`), small poster thumbnail (60px × 84px), title, metadata chips, and right-aligned watch button.
- **Background**: Flat `#171411` with `1px solid #2e2720`.

### Navigation Dock & Back-to-Top
- **Style**: Floating dock anchored at the bottom edge; hanging tab at the top edge.
- **Surface**: Solid `#171411` with crisp `1px solid #2e2720` border.
- **Active State**: Dedicated active indicator pill with bronze highlight.

## Do's and Don'ts

### Do:
- **Do** prioritize anime artwork, editorial typography, and generous whitespace.
- **Do** use 1px crisp borders (`#2e2720`) to define hierarchy instead of shadows.
- **Do** maintain the "Earthy Sepia & Ink" palette (`#0f0d0b`, `#171411`, `#f5f0e8`, `#c29b68`).
- **Do** format technical metadata with `JetBrains Mono` in uppercase with subtle letter-spacing (`0.12em`).
- **Do** ensure all text complies with WCAG AA contrast standards against the dark espresso canvas.
- **Do** wrap all fill images in parent containers with reserved aspect ratios or explicit dimensions to prevent CLS.

### Don't:
- **Don't** add cyberpunk effects, futuristic HUD brackets, sci-fi scanner overlays, or neon glows.
- **Don't** use heavy drop shadows, neon underglows, or multi-stop radial gradient bleeds.
- **Don't** use oversized typography that forces unnatural line breaks on anime titles.
- **Don't** clutter poster cards with excessive badges, animated ribbons, or unnecessary stickers.
- **Don't** use pure cold blue or purple-tinted blacks; keep the foundational ground warm espresso.
- **Don't** use deprecated `priority` on above-the-fold assets that are not genuine LCP candidates.
