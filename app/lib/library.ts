/**
 * Unified Library model.
 *
 * The Library page reflects the user's manual `saved` anime collection.
 * This module is pure (no Firebase): the page fetches/subscribes to `saved`
 * and optional auxiliary metadata (favorites, watch-progress) and merges them
 * here, then filters client-side.
 *
 * Core rule: ONLY items in `saved` appear in the Library. Watch progress
 * and favorites only enrich existing entries (progress bar, episode reached,
 * favorite badge) and NEVER auto-create library entries.
 */

import type { FavoriteAnimeItem } from "./favorites";
import type { LibraryStatus, SavedAnimeItem } from "./saved";
import type { WatchProgressItem } from "./watchProgress";

export type LibraryFilter = "all" | LibraryStatus;

export const LIBRARY_TABS: { key: LibraryFilter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "watching", label: "Watching" },
    { key: "plan", label: "Plan" },
    { key: "on_hold", label: "On Hold" },
    { key: "completed", label: "Completed" },
    { key: "dropped", label: "Dropped" },
];

export const STATUS_LABELS: Record<LibraryStatus, string> = {
    watching: "Watching",
    plan: "Plan to Watch",
    on_hold: "On Hold",
    completed: "Completed",
    dropped: "Dropped",
};

export function isLibraryFilter(value: string | null): value is LibraryFilter {
    return (
        value === "all" ||
        value === "watching" ||
        value === "plan" ||
        value === "on_hold" ||
        value === "completed" ||
        value === "dropped"
    );
}

export interface LibraryEntry {
    animeId: string;
    title: string;
    poster: string;
    status: LibraryStatus;
    /** True when the user has an explicit `saved.status` for this title. */
    statusPinned: boolean;
    isFavorite: boolean;
    /** Latest episode reached, from watch progress. */
    episode: number | null;
    /** 0–100, from watch progress; null when unknown. */
    progressPercent: number | null;
    /** Best available epoch-ms for "recently updated" sort. */
    updatedAt: number | null;
}

function percentOf(item: WatchProgressItem): number | null {
    if (
        item.currentTime === null ||
        item.duration === null ||
        item.duration <= 0
    ) {
        return null;
    }
    return Math.min(
        100,
        Math.max(0, Math.round((item.currentTime / item.duration) * 100))
    );
}

/**
 * Build library entries ONLY from manually saved anime.
 * Favorites and watch-progress enrich existing saved entries and never introduce un-saved titles.
 */
export function buildLibrary(
    saved: SavedAnimeItem[],
    favorites: FavoriteAnimeItem[] = [],
    watchProgress: WatchProgressItem[] = []
): LibraryEntry[] {
    const byId = new Map<string, LibraryEntry>();

    // 1. Populate identity spine strictly from user's manual saved collection
    for (const item of saved) {
        if (!item.animeId) continue;
        const entry: LibraryEntry = {
            animeId: item.animeId,
            title: item.title || "Untitled",
            poster: item.poster || "",
            status: item.status || "plan",
            statusPinned: true,
            isFavorite: false,
            episode: null,
            progressPercent: null,
            updatedAt: item.savedAt ?? null,
        };
        byId.set(item.animeId, entry);
    }

    // 2. Enrich with watch progress (episode and bar) ONLY for items already saved
    for (const item of watchProgress) {
        const entry = byId.get(item.animeId);
        if (entry) {
            entry.episode = item.episode;
            entry.progressPercent = percentOf(item);
        }
    }

    // 3. Enrich with favorite marker ONLY for items already saved
    for (const item of favorites) {
        const entry = byId.get(item.animeId);
        if (entry) {
            entry.isFavorite = true;
        }
    }

    return [...byId.values()].sort(
        (a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)
    );
}

export function countByFilter(
    entries: LibraryEntry[]
): Record<LibraryFilter, number> {
    const counts: Record<LibraryFilter, number> = {
        all: entries.length,
        watching: 0,
        plan: 0,
        on_hold: 0,
        completed: 0,
        dropped: 0,
    };
    for (const entry of entries) counts[entry.status] += 1;
    return counts;
}

export function filterLibrary(
    entries: LibraryEntry[],
    filter: LibraryFilter
): LibraryEntry[] {
    return filter === "all"
        ? entries
        : entries.filter((entry) => entry.status === filter);
}
