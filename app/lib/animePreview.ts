export type AnimePreviewData = {
    id: string;
    title?: string | null;
    poster?: string | null;
    banner?: string | null;
};

const PREVIEW_KEY_PREFIX = "animeverse:preview:";

/**
 * Stores lightweight preview metadata in sessionStorage so navigating to
 * the detail page can show an editorial title and poster preview immediately.
 */
export function seedAnimePreview(anime: {
    id: string;
    title?: string | null;
    poster?: string | null;
    image?: string | null;
    banner?: string | null;
}): void {
    if (typeof window === "undefined" || !anime.id || typeof anime.id !== "string") return;
    try {
        const payload: AnimePreviewData = {
            id: anime.id,
            title: anime.title || null,
            poster: anime.poster || anime.image || null,
            banner: anime.banner || null,
        };
        window.sessionStorage.setItem(
            `${PREVIEW_KEY_PREFIX}${anime.id}`,
            JSON.stringify(payload)
        );
    } catch {
        // quota exceeded or private browsing
    }
}

/**
 * Retrieves cached preview metadata for the specified anime ID.
 * Validates payload structure, ID matching, and field types.
 */
export function getAnimePreview(id: string): AnimePreviewData | null {
    if (typeof window === "undefined" || !id || typeof id !== "string") return null;
    try {
        const raw = window.sessionStorage.getItem(`${PREVIEW_KEY_PREFIX}${id}`);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (
            parsed &&
            typeof parsed === "object" &&
            !Array.isArray(parsed) &&
            typeof parsed.id === "string" &&
            parsed.id === id &&
            (parsed.title === undefined || parsed.title === null || typeof parsed.title === "string") &&
            (parsed.poster === undefined || parsed.poster === null || typeof parsed.poster === "string") &&
            (parsed.banner === undefined || parsed.banner === null || typeof parsed.banner === "string")
        ) {
            return {
                id: parsed.id,
                title: parsed.title || null,
                poster: parsed.poster || null,
                banner: parsed.banner || null,
            };
        }
        return null;
    } catch {
        return null;
    }
}

