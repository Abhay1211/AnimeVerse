# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Anime enthusiasts seeking a technical, ad-free streaming & discovery dashboard with deep AniList integration, seamless library tracking, and historical rating analytics.

## Product Purpose
AnimeVerse is a modern, high-performance anime streaming, catalog discovery, and tracking platform. It exists to provide anime fans with an immersive, ad-free, technical streaming environment combining real-time AniList community metadata with multi-source video playback.

## Positioning
A refined anime discovery and streaming archive combining deep AniList catalog intelligence, interactive historical ratings curves, trailer previews, and episode streaming in a unified, ad-free editorial interface.

## Operating Context
- Web browsers across desktop, tablet, and mobile viewports.
- Integrated AniList OAuth synchronization and personal tracking.
- Video streaming engines (HLS / m3u8 streams, iframe fallbacks) with episode progression tracking and local/Firebase watch history.

## Capabilities and Constraints
- **Capabilities**:
  - Full-width catalog discovery with seasonal collections, top airing, genres, and format filters.
  - Interactive Ratings Timeline (dual-curve AVG SCORE vs. YEAR BEST with Catmull-Rom splines, interactive year point selection, and compact anime previews).
  - Multi-genre selector with interactive filtering and discovery links.
  - Video streaming player with episode selection, skip intro, auto-next, and watch progress memory.
  - Floating Limelight bottom navigation dock (Home, Browse, Search, Continue Watching, Profile).
  - AniList account sync and OAuth authorization.
- **Constraints**:
  - Live community data is powered by the public AniList GraphQL API; respects rate limits with client-side caching.
  - Video stream availability relies on external streaming providers; graceful player error handling is required.
  - Strict dark theme and high-contrast accessibility standards.

## Brand Commitments
- **Name**: AnimeVerse (ANIMEVERSE)
- **Aesthetic**: The Classic Anime Editorial Archive; deep espresso ground (`#0f0d0b`), warm cream typography (`#f5f0e8`), muted bronze interactive accents (`#c29b68`), crisp 1px borders (`#2e2720`), pure flat editorial surfaces, and zero artificial neon glows.
- **Voice**: Restrained, editorial, precise, and thoughtful.

## Evidence on Hand
- AniList GraphQL API integration (`/api/anime/browse`, `/api/anime/home`, `/api/anime/[id]`, `/api/anime/trending`).
- Existing responsive UI components: `AnimeNavbar`, `AnimeHero`, `AnimeSearch`, `AnimeCategories`, `TopTen`, `AnimeGenresSection`, `RatingsTimeline`, `AnimeCard`.
- Full Next.js 16 App Router codebase with Tailwind CSS and Turbopack.

## Product Principles
1. **Zero Ad-Slop & Clutter**: Fast, distraction-free interface prioritizing media playback and discovery over ads and visual bloat.
2. **Technical Precision**: Monospace metrics, exact rating curves, technical corner markers, and authentic data from AniList.
3. **Responsive Fluency**: Seamless scaling from high-resolution desktop viewports to handheld mobile screens with zero horizontal overflow.
4. **Resilient Data Flow**: Instant local optimistic state paired with background fetching and robust error boundaries.

## Accessibility & Inclusion
- High-contrast text on dark backgrounds meeting WCAG AA standards.
- Fully accessible keyboard navigation and ARIA roles on interactive controls, timeline points, and navigation docks.
- Subtitle and audio track affordances in media players.

