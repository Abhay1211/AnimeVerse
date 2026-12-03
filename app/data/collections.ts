/**
 * Named "collections" — the full-catalogue version of a home-page category
 * row (Top Airing, Most Popular, …). A collection is a fixed AniList
 * status/sort combination, not a user-editable filter: `/browse?collection=
 * top-airing` should read as "the Top Airing category," not as if the user
 * had manually picked Status: Releasing.
 *
 * Single source of truth, shared by:
 *   - app/anime/page.tsx        (builds each row's "Show All" href)
 *   - app/browse/page.tsx       (recognises the slug, keeps it out of the
 *                                 normal filter/chip UI, labels the results)
 *   - app/api/anime/browse/route.ts (resolves the slug into the actual
 *                                 AniList status/statusIn/sort arguments)
 *
 * Every value here mirrors the exact query semantics of the matching row in
 * /api/anime/home, so "Show All" and the home row always agree.
 */

export type AnimeCollectionSlug =
    | "top-airing"
    | "most-popular"
    | "top-rated"
    | "most-favorite"
    | "recently-added"
    | "top-upcoming";

export type BrowseSort =
    | "POPULARITY_DESC"
    | "FAVOURITES_DESC"
    | "SCORE_DESC"
    | "TRENDING_DESC"
    | "START_DATE_DESC";

export const BROWSE_SORT_OPTIONS: readonly {
    value: BrowseSort;
    label: string;
}[] = [
    { value: "POPULARITY_DESC", label: "Most Popular" },
    { value: "FAVOURITES_DESC", label: "Most Favorited" },
    { value: "SCORE_DESC", label: "Highest Rated" },
    { value: "TRENDING_DESC", label: "Trending" },
    { value: "START_DATE_DESC", label: "Newest Releases" },
] as const;

export const ALLOWED_BROWSE_SORTS = new Set<BrowseSort>(
    BROWSE_SORT_OPTIONS.map((option) => option.value)
);

export function resolveBrowseSort(
    value: string | null | undefined
): BrowseSort | null {
    if (!value) return null;
    const normalized = value.trim();
    return ALLOWED_BROWSE_SORTS.has(normalized as BrowseSort)
        ? (normalized as BrowseSort)
        : null;
}

export type AnimeCollection = {
    slug: AnimeCollectionSlug;
    /** Short label for the "Show All" link and the subtle Browse label. */
    label: string;
    /** Single AniList `status`, when the row uses one (mutually exclusive with `statusIn`). */
    status?: string;
    /** AniList `status_in`, when the row needs more than one status (e.g. Recently Added excludes only NOT_YET_RELEASED). */
    statusIn?: string[];
    sort: BrowseSort;
};

export const ANIME_COLLECTIONS: Record<AnimeCollectionSlug, AnimeCollection> = {
    "top-airing": {
        slug: "top-airing",
        label: "Top Airing",
        status: "RELEASING",
        sort: "POPULARITY_DESC",
    },
    "most-popular": {
        slug: "most-popular",
        label: "Most Popular",
        sort: "POPULARITY_DESC",
    },
    "top-rated": {
        slug: "top-rated",
        label: "Top Rated",
        sort: "SCORE_DESC",
    },
    "most-favorite": {
        slug: "most-favorite",
        label: "Most Favorited",
        sort: "FAVOURITES_DESC",
    },
    "recently-added": {
        slug: "recently-added",
        label: "Recently Added",
        statusIn: ["RELEASING", "FINISHED", "CANCELLED"],
        sort: "START_DATE_DESC",
    },
    "top-upcoming": {
        slug: "top-upcoming",
        label: "Top Upcoming",
        status: "NOT_YET_RELEASED",
        sort: "POPULARITY_DESC",
    },
};

export const BROWSE_COLLECTION_LIST: readonly AnimeCollection[] = [
    ANIME_COLLECTIONS["top-airing"],
    ANIME_COLLECTIONS["most-popular"],
    ANIME_COLLECTIONS["top-rated"],
    ANIME_COLLECTIONS["most-favorite"],
    ANIME_COLLECTIONS["recently-added"],
    ANIME_COLLECTIONS["top-upcoming"],
];

export function getAnimeCollection(
    slug: string | null | undefined
): AnimeCollection | null {
    if (!slug) return null;
    return Object.prototype.hasOwnProperty.call(ANIME_COLLECTIONS, slug)
        ? ANIME_COLLECTIONS[slug as AnimeCollectionSlug]
        : null;
}
