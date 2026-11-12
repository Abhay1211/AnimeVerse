import type { Anime } from "../data/anime";

export const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const MAX_CACHE_SIZE = 30;

export type CacheEntry = {
    data: Anime;
    timestamp: number;
};

// Module-level cache Map preserving insertion/access order
const cache = new Map<string, CacheEntry>();

/**
 * Retrieves a cached Anime entry if it exists and has not expired.
 * Refreshes its LRU position on access.
 */
export function getCachedAnime(id: string): Anime | null {
    if (!id || typeof id !== "string") return null;

    const entry = cache.get(id);
    if (!entry) return null;

    // Check expiration (10-minute TTL)
    if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
        cache.delete(id);
        return null;
    }

    // Refresh LRU order (delete & re-insert moves key to the end / most recently used)
    cache.delete(id);
    cache.set(id, entry);
    return entry.data;
}

/**
 * Stores an authoritative Anime object in the cache.
 * Evicts the least recently used entry if at capacity.
 */
export function setCachedAnime(id: string, data: Anime): void {
    if (!id || typeof id !== "string" || !data || typeof data !== "object") return;
    // Validate identity: only store if returned data.id matches requested id
    if (String(data.id) !== String(id)) return;

    if (cache.has(id)) {
        cache.delete(id);
    } else if (cache.size >= MAX_CACHE_SIZE) {
        // Evict least-recently-used (first key in Map iteration order)
        const oldestKey = cache.keys().next().value;
        if (oldestKey !== undefined) {
            cache.delete(oldestKey);
        }
    }

    cache.set(id, {
        data,
        timestamp: Date.now(),
    });
}

/**
 * Removes an entry from the cache.
 */
export function removeCachedAnime(id: string): void {
    if (id) cache.delete(id);
}

/**
 * Clears the entire cache (useful for testing or cache resets).
 */
export function clearAnimeCache(): void {
    cache.clear();
}

/**
 * Returns current count of valid (non-expired) entries in the cache.
 */
export function getAnimeCacheSize(): number {
    const now = Date.now();
    for (const [key, entry] of cache.entries()) {
        if (now - entry.timestamp > CACHE_TTL_MS) {
            cache.delete(key);
        }
    }
    return cache.size;
}

/**
 * Helper to inspect the raw cache map for tests or verification.
 */
export function __getRawCache(): Map<string, CacheEntry> {
    return cache;
}

