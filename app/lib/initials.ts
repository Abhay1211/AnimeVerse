/**
 * Up-to-2-letter initials for a display name, e.g. "Abhay Raghav" -> "AR".
 * Falls back to "AV" (AnimeVerse) for an empty/whitespace-only name.
 *
 * Mirrors the identical local helper in app/profile/page.tsx (the original,
 * unrelated to this file) — kept separate rather than importing across into
 * that page, but shared here between the components that both need it
 * (AnimeNavbar's compact trigger avatar, AccountMenu's identity header).
 */
export function initialsFor(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || "").join("") || "AV";
}
