import type { Anime } from "../data/anime";

export const BROWSE_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes (matches route revalidate = 300)
export const MAX_BROWSE_CACHE_SIZE = 40;

export type BrowsePaginationMeta = {
    currentPage: number;
    lastPage: number;
    perPage: number;
    hasNextPage: boolean;
    /** Backward-compatible numeric total (exact when known, else upstream/minimum estimate). */
    total: number;
    /** True only when total count is provably exact (final page or empty page 1). */
    totalIsExact: boolean;
    /** Exact total when `totalIsExact` is true, otherwise null. */
    exactTotal: number | null;
    /** True when upstream has additional pages beyond `currentPage` and exact count is unknown. */
    totalIsCapped: boolean;
    /** Lower bound of matching results established by fetched items + `hasNextPage`. */
    minimumTotal: number;
};

export type BrowseResponseData = {
    anime: Anime[];
    pagination: BrowsePaginationMeta;
};

export type BrowseQueryDescriptor = {
    page: number;
    perPage: number;
    genres: string[];
    format: string;
    status: string;
    season: string;
    seasonYear: string;
    search: string;
    sort: string;
    collection: string;
    isAdult: boolean;
};

type CacheEntry = {
    data: BrowseResponseData;
    timestamp: number;
};

const responseCache = new Map<string, CacheEntry>();

/**
 * Builds a deterministic, collision-free cache key covering every normalized
 * filter/mode parameter (strictly isolating `isAdult: true` from `false`).
 */
export function buildBrowseCacheKey(query: BrowseQueryDescriptor): string {
    const normalizedGenres = [...new Set(query.genres)]
        .map((g) => g.trim())
        .filter(Boolean)
        .sort();

    return JSON.stringify({
        page: query.page,
        perPage: query.perPage,
        genres: normalizedGenres,
        format: query.format.trim(),
        status: query.status.trim(),
        season: query.season.trim(),
        seasonYear: query.seasonYear.trim(),
        search: query.search.trim(),
        sort: query.sort.trim(),
        collection: query.collection.trim(),
        isAdult: Boolean(query.isAdult),
    });
}

export function getCachedBrowse(key: string): BrowseResponseData | null {
    if (!key) return null;

    const entry = responseCache.get(key);
    if (!entry) return null;

    if (Date.now() - entry.timestamp > BROWSE_CACHE_TTL_MS) {
        responseCache.delete(key);
        return null;
    }

    // Refresh LRU order
    responseCache.delete(key);
    responseCache.set(key, entry);
    return entry.data;
}

export function setCachedBrowse(key: string, data: BrowseResponseData): void {
    if (!key || !data || !Array.isArray(data.anime)) return;

    if (responseCache.has(key)) {
        responseCache.delete(key);
    } else if (responseCache.size >= MAX_BROWSE_CACHE_SIZE) {
        const oldestKey = responseCache.keys().next().value;
        if (oldestKey !== undefined) {
            responseCache.delete(oldestKey);
        }
    }

    responseCache.set(key, {
        data,
        timestamp: Date.now(),
    });
}

export function clearBrowseCache(): void {
    responseCache.clear();
}

export type BrowseFetchResult =
    | {
          ok: true;
          status: 200;
          data: BrowseResponseData;
          fromCache: boolean;
      }
    | {
          ok: false;
          status: number;
          rateLimited: boolean;
          retryAfter: number | null;
          errorMessage: string;
      };

type InFlightEntry = {
    promise: Promise<BrowseFetchResult>;
    controller: AbortController;
    subscribers: number;
};

const inFlightRequests = new Map<string, InFlightEntry>();

/**
 * Fetches `/api/anime/browse?...` with bounded LRU caching, in-flight request
 * deduplication, and reference-counted AbortSignal cancellation. Never caches
 * failed, aborted, or 429 rate-limited responses.
 */
export async function fetchBrowseCached(
    cacheKey: string,
    url: string,
    {
        signal,
        bypassCache = false,
    }: { signal?: AbortSignal; bypassCache?: boolean } = {}
): Promise<BrowseFetchResult> {
    if (!bypassCache) {
        const cached = getCachedBrowse(cacheKey);
        if (cached) {
            return { ok: true, status: 200, data: cached, fromCache: true };
        }
    }

    let entry = !bypassCache ? inFlightRequests.get(cacheKey) : undefined;
    if (!entry) {
        const controller = new AbortController();
        const promise = fetch(url, { signal: controller.signal })
            .then(async (response): Promise<BrowseFetchResult> => {
                if (response.status === 429) {
                    const data = await response.json().catch(() => null);
                    const retryAfter = Number(
                        response.headers.get("Retry-After") ||
                            data?.retryAfter ||
                            60
                    );
                    return {
                        ok: false,
                        status: 429,
                        rateLimited: true,
                        retryAfter:
                            Number.isFinite(retryAfter) && retryAfter > 0
                                ? retryAfter
                                : 60,
                        errorMessage:
                            data?.message ||
                            "AniList metadata rate limit reached. Please wait before retrying.",
                    };
                }

                const data = await response.json().catch(() => null);
                if (!response.ok || !data || !Array.isArray(data.anime)) {
                    return {
                        ok: false,
                        status: response.status || 500,
                        rateLimited: false,
                        retryAfter: null,
                        errorMessage:
                            data?.error ||
                            "Could not load the catalog. Please try again.",
                    };
                }

                const payload: BrowseResponseData = {
                    anime: data.anime,
                    pagination: {
                        currentPage: Number(data.pagination?.currentPage || 1),
                        lastPage: Number(data.pagination?.lastPage || 1),
                        perPage: Number(data.pagination?.perPage || 24),
                        hasNextPage: Boolean(data.pagination?.hasNextPage),
                        total: Number(data.pagination?.total ?? 0),
                        totalIsExact: Boolean(data.pagination?.totalIsExact),
                        exactTotal:
                            typeof data.pagination?.exactTotal === "number"
                                ? data.pagination.exactTotal
                                : null,
                        totalIsCapped: Boolean(data.pagination?.totalIsCapped),
                        minimumTotal: Number(
                            data.pagination?.minimumTotal ?? data.anime.length
                        ),
                    },
                };

                setCachedBrowse(cacheKey, payload);
                return {
                    ok: true,
                    status: 200,
                    data: payload,
                    fromCache: false,
                };
            })
            .finally(() => {
                if (inFlightRequests.get(cacheKey)?.promise === promise) {
                    inFlightRequests.delete(cacheKey);
                }
            });

        entry = { promise, controller, subscribers: 0 };
        inFlightRequests.set(cacheKey, entry);
    }

    entry.subscribers += 1;
    const activeEntry = entry;

    const onAbort = () => {
        activeEntry.subscribers = Math.max(0, activeEntry.subscribers - 1);
        if (activeEntry.subscribers === 0) {
            activeEntry.controller.abort();
            if (inFlightRequests.get(cacheKey) === activeEntry) {
                inFlightRequests.delete(cacheKey);
            }
        }
    };

    if (signal) {
        if (signal.aborted) {
            onAbort();
            throw new DOMException("Aborted", "AbortError");
        }
        signal.addEventListener("abort", onAbort, { once: true });
    }

    try {
        return await activeEntry.promise;
    } finally {
        if (signal) {
            signal.removeEventListener("abort", onAbort);
        }
    }
}
