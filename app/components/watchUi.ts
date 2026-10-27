/**
 * Shared typography + control styling for the watch-page UI.
 *
 * Video Hosts, the Sub/Dub + Server controls, Seasons, the Episodes heading
 * and its search box all pull their font family, size, weight, padding, height
 * and radius from here so they read as one monospace design system rather than
 * each component picking its own values.
 *
 * `font-mono` resolves to JetBrains Mono via the `@theme` override in
 * globals.css — the same face the rest of AnimeVerse uses.
 */

/**
 * Shared typography + control styling for the watch-page UI.
 *
 * Designed according to the Cinematic Screening Theatre direction:
 * - Manrope (font-sans) for human-readable labels, section titles, and controls
 * - JetBrains Mono (font-mono) strictly for numerical and telemetry readouts
 * - Quiet dark slate surfaces, subtle 1px border hierarchy, and disciplined cyan accents
 */

/** Section headings: "Video Hosts", "Seasons", "Episodes", "Discussion". */
export const watchSectionHeading =
    "text-sm font-semibold tracking-tight text-white flex items-center gap-2";

/** Small muted telemetry label, e.g. "AUDIO", "SERVERS". */
export const watchMutedLabel =
    "font-mono text-[11px] font-medium tracking-wide text-white/50";

/** Secondary metadata line under a title. */
export const watchMeta = "text-xs text-white/50";

const PILL_BASE =
    "rounded-lg border px-3 py-1.5 text-xs font-medium leading-none transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400/60 select-none";

const PILL_ACTIVE =
    "border-cyan-400/60 bg-cyan-950/40 text-cyan-200 font-semibold";

const PILL_INACTIVE =
    "border-white/10 bg-white/[0.03] text-white/65 hover:border-white/20 hover:bg-white/[0.07] hover:text-white active:bg-white/[0.1]";

/** Small circular icon button, e.g. the Seasons row's scroll arrows. */
export const watchCircleButton =
    "flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-white/60 transition-colors duration-150 hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400/60";

/**
 * The one pill button used for language, server and season selection.
 * `interactive` adds the hand cursor — pass `false` for a non-clickable
 * current-state element rendered with the active look.
 */
export function watchPill(active: boolean, interactive = true): string {
    return [
        interactive ? "cursor-pointer" : "",
        PILL_BASE,
        active ? PILL_ACTIVE : PILL_INACTIVE,
    ]
        .filter(Boolean)
        .join(" ");
}

/** Episode search field — clean slate styling with subtle focus ring. */
export const watchSearchInput =
    "h-9 w-full rounded-lg border border-white/10 bg-[#050813] pl-8 pr-3 text-xs text-white placeholder:text-white/35 outline-none transition-colors duration-150 focus:border-cyan-400/50 focus:ring-1 focus:ring-cyan-400/30";
