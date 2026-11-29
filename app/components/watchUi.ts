/**
 * Shared typography + control styling for the watch-page UI.
 *
 * Designed according to the Classic Anime Editorial Archive direction:
 * - Manrope (font-sans) for human-readable labels, section titles, and controls
 * - JetBrains Mono (font-mono) strictly for numerical and telemetry readouts
 * - Earthy Sepia & Ink surfaces, subtle 1px border hierarchy, and muted bronze accents
 */

/** Section headings: "Video Hosts", "Seasons", "Episodes", "Discussion". */
export const watchSectionHeading =
    "text-sm font-semibold tracking-tight text-[#f5f0e8] flex items-center gap-2";

/** Small muted telemetry label, e.g. "AUDIO", "SERVERS". */
export const watchMutedLabel =
    "font-mono text-[11px] font-medium tracking-wide text-[#6e665b]";

/** Secondary metadata line under a title. */
export const watchMeta = "text-xs text-[#a89f91]";

const PILL_BASE =
    "rounded-lg border px-3 py-1.5 text-xs font-medium leading-none transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#c29b68] select-none shrink-0 whitespace-nowrap";

const PILL_ACTIVE =
    "border-[#c29b68] bg-[#1e1a16] text-[#c29b68] font-semibold";

const PILL_INACTIVE =
    "border-[#2e2720] bg-[#171411] text-[#a89f91] hover:border-[#6e665b] hover:bg-[#1e1a16] hover:text-[#f5f0e8] active:bg-[#2e2720]";

/** Small circular icon button, e.g. the Seasons row's scroll arrows. */
export const watchCircleButton =
    "flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#2e2720] bg-[#171411] text-[#a89f91] transition-colors duration-150 hover:border-[#6e665b] hover:text-[#f5f0e8] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#c29b68]";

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

/** Episode search field — clean editorial styling with subtle focus ring. */
export const watchSearchInput =
    "h-9 w-full rounded-lg border border-[#2e2720] bg-[#171411] pl-8 pr-3 text-xs text-[#f5f0e8] placeholder:text-[#6e665b] outline-none transition-colors duration-150 focus:border-[#c29b68] focus:ring-1 focus:ring-[#c29b68]/40";
