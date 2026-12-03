const TMDB_API = "https://api.themoviedb.org/3";
const TMDB_IMAGE = "https://image.tmdb.org/t/p";

const TVDB_API = "https://api4.thetvdb.com/v4";

type TmdbSearchResult = {
    id: number;
    name?: string;
    original_name?: string;
    first_air_date?: string;
    poster_path?: string | null;
    backdrop_path?: string | null;
};
type TmdbSearchResponse = {
    results: TmdbSearchResult[];
};

type TmdbImage = {
    file_path: string;
    vote_average: number;
    width: number;
    height: number;
};

type TmdbImagesResponse = {
    posters: TmdbImage[];
    backdrops: TmdbImage[];
    logos: TmdbImage[];
};

type TvdbSearchResult = {
    id?: string;
    tvdb_id?: string;
    name?: string;
    title?: string;
    name_translated?: string;
    year?: string;
};

type TvdbSearchResponse = {
    data?: TvdbSearchResult[];
};

type TvdbArtworkType = {
    id: number;
    name?: string;
    slug?: string;
    recordType?: string;
};

type TvdbArtwork = {
    id: number;
    image?: string;
    thumbnail?: string;
    score?: number;
    includesText?: boolean;
    language?: string;
};

type TvdbArtworksResponse = {
    data?: {
        artworks?: TvdbArtwork[];
    };
};

let tvdbToken: string | null = null;
let tvdbTokenExpiresAt = 0;
type TmdbArtwork = {
    poster: string | null;
    banner: string | null;
    logo: string | null;
};

const MAX_TMDB_CACHE_ENTRIES = 500;

/**
 * Bounded LRU-evicting Promise cache to prevent unbounded memory growth
 * while preserving in-flight Promise deduplication and error-eviction.
 */
class BoundedPromiseCache<T> {
    private readonly map = new Map<string, Promise<T>>();
    private readonly maxSize: number;

    constructor(maxSize = MAX_TMDB_CACHE_ENTRIES) {
        this.maxSize = maxSize;
    }

    get(key: string): Promise<T> | undefined {
        const value = this.map.get(key);
        if (value === undefined) return undefined;
        // Refresh recency for LRU eviction
        this.map.delete(key);
        this.map.set(key, value);
        return value;
    }

    set(key: string, value: Promise<T>): void {
        if (this.map.has(key)) {
            this.map.delete(key);
        } else if (this.map.size >= this.maxSize) {
            const oldestKey = this.map.keys().next().value;
            if (oldestKey !== undefined) {
                this.map.delete(oldestKey);
            }
        }
        this.map.set(key, value);
    }

    delete(key: string): void {
        this.map.delete(key);
    }
}

const artworkCache = new BoundedPromiseCache<TmdbArtwork>();
let tvdbLogoTypeId: number | null = null;

function getTmdbHeaders() {
    const token = process.env.TMDB_API_TOKEN;

    if (!token) {
        throw new Error("TMDB_API_TOKEN is not configured");
    }

    return {
        Authorization: `Bearer ${token}`,
        accept: "application/json",
    };
}

function getTvdbApiKey() {
    const key = process.env.THETVDB_API_KEY;

    if (!key) {
        throw new Error("THETVDB_API_KEY is not configured");
    }

    return key;
}

async function getTvdbToken() {
    if (
        tvdbToken &&
        Date.now() < tvdbTokenExpiresAt
    ) {
        return tvdbToken;
    }

    const response = await fetch(`${TVDB_API}/login`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            accept: "application/json",
        },
        body: JSON.stringify({
            apikey: getTvdbApiKey(),
        }),
    });

    if (!response.ok) {
        throw new Error(
            `TheTVDB authentication failed: ${response.status}`
        );
    }

    const result = await response.json();
    const token = result?.data?.token;

    if (!token) {
        throw new Error(
            "TheTVDB authentication returned no token"
        );
    }

    tvdbToken = token;

    // TheTVDB tokens are valid for one month.
    // Refresh a little early.
    tvdbTokenExpiresAt =
        Date.now() + 25 * 24 * 60 * 60 * 1000;

    return token;
}

async function getTvdbHeaders() {
    const token = await getTvdbToken();

    return {
        Authorization: `Bearer ${token}`,
        accept: "application/json",
    };
}

function imageUrl(
    path: string | null | undefined,
    size: string
) {
    return path
        ? `${TMDB_IMAGE}/${size}${path}`
        : null;
}

function normalizeTitle(title: string) {
    return title
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
}

/**
 * AniList often gives a season-specific title while TMDB stores artwork on
 * the franchise-level series (for example, "Bleach: Thousand-Year Blood War
 * - The Calamity" → "Bleach"). Keep the original title first, then try the
 * season-stripped and franchise-base variants.
 */
function titleVariants(title: string): string[] {
    const withoutSeason = title
        .replace(
            /\s+(season|s)\s*\d+(\s*part\s*\d+)?$/i,
            ""
        )
        .replace(
            /\s+(part|cour)\s*\d+$/i,
            ""
        )
        .trim();

    // Avoid splitting "Re:ZERO" into "Re"
    let franchiseBase = withoutSeason;
    if (withoutSeason.includes(" - ")) {
        franchiseBase = withoutSeason.split(/\s+-\s+/)[0].trim();
    } else if (withoutSeason.includes(": ") && !/^re:\s*/i.test(withoutSeason)) {
        franchiseBase = withoutSeason.split(/:\s+/)[0].trim();
    }

    return [title.trim(), withoutSeason, franchiseBase].filter(
        (variant, index, variants) =>
            variant.length > 2 &&
            variants.indexOf(variant) === index
    );
}

function findTvdbMatch(
    results: TvdbSearchResult[],
    title: string,
    year: number | null
) {
    const normalizedTitle = normalizeTitle(title);

    const exactMatch = results.find((result) => {
        const names = [
            result.name,
            result.title,
            result.name_translated,
        ].filter(Boolean) as string[];

        return names.some(
            (name) =>
                normalizeTitle(name) === normalizedTitle
        );
    });

    if (exactMatch) {
        return exactMatch;
    }

    if (year) {
        const yearMatch = results.find(
            (result) =>
                Number(result.year) === year
        );

        if (yearMatch) {
            return yearMatch;
        }
    }

    return results[0] ?? null;
}

async function getTheTvdbLogo(
    title: string,
    year: number | null
) {
    try {
        const headers = await getTvdbHeaders();

        const queries = titleVariants(title).map(
            (query, index) => ({
                query,
                year: index === 0 ? year : null,
            })
        );

        let show: TvdbSearchResult | null = null;

        for (const search of queries) {
            const searchParams = new URLSearchParams({
                query: search.query,
                type: "series",
                limit: "10",
            });

            if (search.year) {
                searchParams.set(
                    "year",
                    String(search.year)
                );
            }

            const searchResponse = await fetch(
                `${TVDB_API}/search?${searchParams}`,
                {
                    headers,
                    next: {
                        revalidate: 86400,
                    },
                }
            );

            if (!searchResponse.ok) {
                continue;
            }

            const searchData: TvdbSearchResponse =
                await searchResponse.json();

            show = findTvdbMatch(
                searchData.data ?? [],
                search.query,
                search.year
            );

            if (show) {
                break;
            }
        }

        const tvdbId =
            show?.tvdb_id ??
            show?.id?.replace("series-", "");

        if (!tvdbId) {
            return null;
        }

        if (!tvdbLogoTypeId) {
            const typesResponse = await fetch(
                `${TVDB_API}/artwork/types`,
                {
                    headers,
                    next: {
                        revalidate: 604800,
                    },
                }
            );

            if (!typesResponse.ok) {
                return null;
            }

            const typesResult =
                await typesResponse.json();

            const types: TvdbArtworkType[] =
                typesResult?.data ?? [];

            const logoType = types.find((type) => {
                const name =
                    type.name?.toLowerCase() ?? "";

                const slug =
                    type.slug?.toLowerCase() ?? "";

                const recordType =
                    type.recordType?.toLowerCase() ?? "";

                return (
                    recordType === "series" &&
                    (name.includes("logo") ||
                        slug.includes("logo"))
                );
            });

            if (!logoType) {
                return null;
            }

            tvdbLogoTypeId = logoType.id;
        }

        const artworkParams = new URLSearchParams({
            lang: "eng",
            type: String(tvdbLogoTypeId),
        });

        const artworksResponse = await fetch(
            `${TVDB_API}/series/${tvdbId}/artworks?${artworkParams}`,
            {
                headers,
                next: {
                    revalidate: 86400,
                },
            }
        );

        if (!artworksResponse.ok) {
            return null;
        }

        const artworksData: TvdbArtworksResponse =
            await artworksResponse.json();

        const artworks =
            artworksData.data?.artworks ?? [];

        const logo = [...artworks]
            .filter(
                (artwork) =>
                    artwork.image &&
                    artwork.includesText !== false
            )
            .sort(
                (a, b) =>
                    (b.score ?? 0) -
                    (a.score ?? 0)
            )[0];

        return logo?.image ?? null;
    } catch (error) {
        console.error(
            `TheTVDB logo lookup failed for "${title}":`,
            error
        );

        return null;
    }
}

/**
 * Resolve the best-matching TMDB TV show for an anime title/year.
 * Shared by artwork and per-episode image lookups.
 */
async function findTmdbShow(
    title: string,
    year: number | null
): Promise<TmdbSearchResult | null> {
    const variants = titleVariants(title);

    for (const [index, queryTitle] of variants.entries()) {
        const params = new URLSearchParams({
            query: queryTitle,
            include_adult: "false",
            language: "en-US",
            page: "1",
        });

        // Only constrain the original season title by year. The franchise
        // title may have started years earlier than the AniList season.
        if (year && index === 0) {
            params.set("first_air_date_year", String(year));
        }

        const searchResponse = await fetch(
            `${TMDB_API}/search/tv?${params}`,
            {
                headers: getTmdbHeaders(),
                next: { revalidate: 86400 },
            }
        );

        if (!searchResponse.ok) {
            if (index === 0) continue;
            throw new Error("TMDB search failed");
        }

        const searchData: TmdbSearchResponse =
            await searchResponse.json();
        const results = searchData.results ?? [];
        if (results.length === 0) continue;

        const normalizedTitle = normalizeTitle(queryTitle);

        const exactTitleMatch = results.find((result) => {
            const names = [
                result.name,
                result.original_name,
            ].filter(Boolean) as string[];

            return names.some(
                (name) => normalizeTitle(name) === normalizedTitle
            );
        });

        if (exactTitleMatch) return exactTitleMatch;

        if (year && index === 0) {
            const yearMatch = results.find((result) =>
                result.first_air_date?.startsWith(String(year))
            );

            if (yearMatch) return yearMatch;
        }

        // Substring / prefix match for franchise bases (e.g. "Demon Slayer" matching "Demon Slayer: Kimetsu no Yaiba")
        const prefixMatch = results.find((result) => {
            const names = [
                result.name,
                result.original_name,
            ].filter(Boolean) as string[];

            return names.some((name) => {
                const norm = normalizeTitle(name);
                return norm.startsWith(normalizedTitle) || normalizedTitle.startsWith(norm);
            });
        });

        if (prefixMatch) return prefixMatch;

        // Fallback to top result if query was a stripped franchise variant or year matched
        if (index > 0 || (year && results[0]?.first_air_date?.startsWith(String(year)))) {
            return results[0];
        }
    }

    return null;
}

async function fetchTmdbArtwork(
    title: string,
    year: number | null
) {
    const show = await findTmdbShow(title, year);

    /*
     * If TMDB can't find the show at all,
     * still try TheTVDB for a logo.
     */
    if (!show) {
        return {
            poster: null,
            banner: null,
            logo: await getTheTvdbLogo(
                title,
                year
            ),
        };
    }

    const imagesResponse = await fetch(
        `${TMDB_API}/tv/${show.id}/images?include_image_language=en,null`,
        {
            headers: getTmdbHeaders(),
            next: {
                revalidate: 86400,
            },
        }
    );

    if (!imagesResponse.ok) {
        throw new Error(
            "TMDB images request failed"
        );
    }

    const images: TmdbImagesResponse =
        await imagesResponse.json();

    const bestLogo = [...images.logos]
        .filter((logo) => logo.file_path)
        .sort((a, b) => {
            const aScore =
                a.vote_average * 10 +
                Math.min(a.width / Math.max(a.height, 1), 10);

            const bScore =
                b.vote_average * 10 +
                Math.min(b.width / Math.max(b.height, 1), 10);

            return bScore - aScore;
        })[0];

    const tmdbLogo = imageUrl(
        bestLogo?.file_path,
        "w500"
    );

    /*
 * TMDB is the primary logo source.
 * Fall back to TheTVDB only when TMDB has no logo.
 */
    const logo =
        tmdbLogo ??
        (await getTheTvdbLogo(title, year));

    const bestPoster = images.posters
        .filter((image) => image.file_path)
        .sort(
            (a, b) =>
                (b.vote_average ?? 0) -
                (a.vote_average ?? 0)
        )[0];

    const bestBanner = [...images.backdrops]
        .filter((image) => image.file_path)
        .sort((a, b) => {
            const aScore =
                a.vote_average * 10 +
                Math.min(a.width / Math.max(a.height, 1), 3);

            const bScore =
                b.vote_average * 10 +
                Math.min(b.width / Math.max(b.height, 1), 3);

            return bScore - aScore;
        })[0];

    return {
        poster: imageUrl(
            bestPoster?.file_path,
            "w500"
        ),

        banner: imageUrl(
            bestBanner?.file_path,
            "w1280"
        ),

        logo,
    };
}
/* ============================================================
   TRAILER & CINEMATIC SHOWCASE
   AniList's own `Media.trailer` is the primary trailer source
   (resolved in app/data/anime.ts, no fetch needed). TMDB also
   carries official trailers, teasers, and promotional videos via
   its `/videos` endpoint. We rank and expose them for the IMDb-style
   cinematic trailer showcase on anime detail pages.
   ============================================================ */

export type TmdbShowcaseVideo = {
    id: string;
    key: string;
    name: string;
    site: string;
    type: string;
    official: boolean;
    language: string | null;
    publishedAt?: string | null;
};

type TmdbVideo = {
    id?: string;
    key: string;
    site: string;
    type: string;
    official?: boolean;
    iso_639_1?: string;
    name?: string;
    published_at?: string;
};

type TmdbVideosResponse = {
    results?: TmdbVideo[];
};

/**
 * Score videos for cinematic priority:
 * 1. Official YouTube trailers
 * 2. English-language trailers
 * 3. Japanese-language trailers as fallback
 * 4. Official teasers
 * 5. Other trailers/teasers
 */
function trailerScore(video: TmdbVideo): number {
    let score = 0;

    if (video.type === "Trailer") {
        score += video.official ? 100 : 80;
    } else if (video.type === "Teaser") {
        score += video.official ? 60 : 40;
    } else {
        score += 10;
    }

    if (video.iso_639_1 === "en") {
        score += 15;
    } else if (video.iso_639_1 === "ja") {
        score += 8;
    }

    const name = (video.name || "").toLowerCase();
    if (
        name.includes("official trailer") ||
        name.includes("main trailer") ||
        name.includes("trailer 1")
    ) {
        score += 10;
    } else if (
        name.includes("trailer") ||
        name.includes("preview") ||
        name.includes("pv")
    ) {
        score += 5;
    }

    return score;
}

/**
 * Find matching TMDB media for TV shows or Movies.
 */
async function findTmdbMedia(
    title: string,
    year: number | null,
    isMovie: boolean = false
): Promise<{ id: number; mediaType: "tv" | "movie" } | null> {
    const primaryType: "tv" | "movie" = isMovie ? "movie" : "tv";
    const fallbackType: "tv" | "movie" = isMovie ? "tv" : "movie";

    for (const type of [primaryType, fallbackType]) {
        for (const [index, queryTitle] of titleVariants(title).entries()) {
            const params = new URLSearchParams({
                query: queryTitle,
                include_adult: "false",
                language: "en-US",
                page: "1",
            });

            if (year && index === 0) {
                params.set(
                    type === "movie" ? "primary_release_year" : "first_air_date_year",
                    String(year)
                );
            }

            try {
                const searchResponse = await fetch(
                    `${TMDB_API}/search/${type}?${params}`,
                    {
                        headers: getTmdbHeaders(),
                        next: { revalidate: 86400 },
                    }
                );

                if (!searchResponse.ok) continue;

                const searchData: {
                    results?: Array<{
                        id: number;
                        name?: string;
                        original_name?: string;
                        title?: string;
                        original_title?: string;
                        first_air_date?: string;
                        release_date?: string;
                    }>;
                } = await searchResponse.json();

                const results = searchData.results ?? [];
                if (results.length === 0) continue;

                const normalizedTitle = normalizeTitle(queryTitle);
                const exactTitleMatch = results.find((result) => {
                    const names = [
                        result.name,
                        result.original_name,
                        result.title,
                        result.original_title,
                    ].filter(Boolean) as string[];

                    return names.some(
                        (name) => normalizeTitle(name) === normalizedTitle
                    );
                });

                if (exactTitleMatch) {
                    return { id: exactTitleMatch.id, mediaType: type };
                }

                if (year && index === 0) {
                    const yearMatch = results.find((result) => {
                        const date = result.first_air_date || result.release_date;
                        return date?.startsWith(String(year));
                    });
                    if (yearMatch) {
                        return { id: yearMatch.id, mediaType: type };
                    }
                }

                return { id: results[0].id, mediaType: type };
            } catch {
                continue;
            }
        }
    }

    return null;
}

async function fetchTmdbTrailers(
    title: string,
    year: number | null,
    isMovie: boolean = false,
    anilistTrailerId?: string | null
): Promise<TmdbShowcaseVideo[]> {
    const media = await findTmdbMedia(title, year, isMovie);

    let rawVideos: TmdbVideo[] = [];

    if (media) {
        try {
            const response = await fetch(
                `${TMDB_API}/${media.mediaType}/${media.id}/videos?include_video_language=en,ja,null`,
                {
                    headers: getTmdbHeaders(),
                    next: { revalidate: 86400 },
                }
            );

            if (response.ok) {
                const data: TmdbVideosResponse = await response.json();
                rawVideos = data.results ?? [];
            }
        } catch (error) {
            console.error(`TMDB videos fetch failed for "${title}":`, error);
        }
    }

    const youtubeVideos = rawVideos.filter(
        (v) =>
            v.site === "YouTube" &&
            Boolean(v.key) &&
            (v.type === "Trailer" || v.type === "Teaser")
    );

    youtubeVideos.sort((a, b) => trailerScore(b) - trailerScore(a));

    const cleanAnilistTrailer = anilistTrailerId?.trim() || null;
    const seen = new Set<string>();
    const result: TmdbShowcaseVideo[] = [];

    for (const v of youtubeVideos) {
        if (!v.key || seen.has(v.key)) continue;
        seen.add(v.key);
        result.push({
            id: v.id || v.key,
            key: v.key,
            name: v.name || "Trailer",
            site: "YouTube",
            type: v.type || "Trailer",
            official: Boolean(v.official),
            language: v.iso_639_1 || null,
            publishedAt: v.published_at || null,
        });
    }

    if (cleanAnilistTrailer && !seen.has(cleanAnilistTrailer)) {
        result.unshift({
            id: cleanAnilistTrailer,
            key: cleanAnilistTrailer,
            name: "Official Trailer",
            site: "YouTube",
            type: "Trailer",
            official: true,
            language: "en",
            publishedAt: null,
        });
    } else if (cleanAnilistTrailer && seen.has(cleanAnilistTrailer)) {
        const index = result.findIndex((v) => v.key === cleanAnilistTrailer);
        if (index > 0) {
            const [item] = result.splice(index, 1);
            result.unshift(item);
        }
    }

    if (result.length === 0) {
        return [];
    }

    // Server-side playability validation: prune geoblocked / unembeddable YouTube videos
    const candidateChecks = await Promise.all(
        result.map(async (v) => ({
            video: v,
            playable: await isYouTubePlayable(v.key),
        }))
    );

    const playableResult = candidateChecks
        .filter((c) => c.playable)
        .map((c) => c.video);

    return playableResult.length > 0 ? playableResult : result;
}

const youtubePlayabilityCache = new BoundedPromiseCache<boolean>();

/**
 * Validates whether a YouTube video key is currently playable and embeddable.
 * Prunes videos flagged with UNPLAYABLE (geoblocked/removed) or LOGIN_REQUIRED.
 */
export function isYouTubePlayable(key: string): Promise<boolean> {
    const cleanKey = key.trim();
    if (!cleanKey) return Promise.resolve(false);

    const cached = youtubePlayabilityCache.get(cleanKey);
    if (cached) return cached;

    const request = (async () => {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 2500);
            const res = await fetch(`https://www.youtube.com/embed/${cleanKey}`, {
                headers: {
                    "User-Agent":
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                    Referer: "http://localhost:3000/",
                },
                signal: controller.signal,
            });
            clearTimeout(timeoutId);
            if (!res.ok) return false;
            const text = await res.text();
            if (
                text.includes("UNPLAYABLE") ||
                text.includes("LOGIN_REQUIRED") ||
                text.includes("LIVE_STREAM_OFFLINE")
            ) {
                return false;
            }
            return true;
        } catch {
            return false;
        }
    })();

    youtubePlayabilityCache.set(cleanKey, request);
    return request;
}

const showcaseTrailerCache = new BoundedPromiseCache<TmdbShowcaseVideo[]>();

/**
 * Ranked, deduplicated list of YouTube trailers and teasers for an anime title.
 * Caches results per title/year/mediaType/anilistTrailer.
 */
export function getTmdbTrailers(
    title: string,
    year: number | null,
    isMovie: boolean = false,
    anilistTrailerId?: string | null
): Promise<TmdbShowcaseVideo[]> {
    const key = `${normalizeTitle(title)}:${year ?? ""}:${isMovie ? "m" : "t"}:${anilistTrailerId ?? ""}`;

    const cached = showcaseTrailerCache.get(key);
    if (cached) return cached;

    const request = fetchTmdbTrailers(title, year, isMovie, anilistTrailerId).catch((error) => {
        showcaseTrailerCache.delete(key);
        console.error(`TMDB showcase trailers lookup failed for "${title}":`, error);
        return [] as TmdbShowcaseVideo[];
    });

    showcaseTrailerCache.set(key, request);

    return request;
}

const trailerCache = new BoundedPromiseCache<string | null>();

/**
 * YouTube trailer id for an anime, resolved via TMDB by title/year —
 * used only as a fallback when AniList has none. Cached per title/year
 * like the other TMDB lookups above.
 */
export function getTmdbTrailerId(
    title: string,
    year: number | null
): Promise<string | null> {
    const key = `${normalizeTitle(title)}:${year ?? ""}`;

    const cached = trailerCache.get(key);
    if (cached) return cached;

    const request = getTmdbTrailers(title, year, false).then(
        (trailers) => trailers[0]?.key ?? null
    ).catch((error) => {
        trailerCache.delete(key);
        console.error(`TMDB trailer lookup failed for "${title}":`, error);
        return null;
    });

    trailerCache.set(key, request);

    return request;
}

export function getTmdbArtwork(
    title: string,
    year: number | null
) {
    const key = `${normalizeTitle(title)}:${year ?? ""}`;

    const cached = artworkCache.get(key);

    if (cached) {
        return cached;
    }

    const request = fetchTmdbArtwork(title, year).catch(
        (error) => {
            artworkCache.delete(key);
            throw error;
        }
    );

    artworkCache.set(key, request);

    return request;
}

/* ============================================================
   PER-EPISODE IMAGES (TMDB stills)
   TMDB "stills" are real frames from each episode — the same
   source Z-Anime-style sites use. Coverage is per-title.
   ============================================================ */

export type TmdbEpisode = {
    /** 1-based ABSOLUTE episode number across the whole series. */
    number: number;
    seasonNumber: number;
    episodeNumber: number;
    title: string | null;
    thumbnail: string | null;
};

type TmdbSeasonEpisode = {
    episode_number?: number;
    season_number?: number;
    order?: number;
    name?: string | null;
    still_path?: string | null;
};

type TmdbSeasonResponse = {
    episodes?: TmdbSeasonEpisode[];
};

type TmdbTvDetails = {
    seasons?: { season_number: number; episode_count: number }[];
};

type TmdbEpisodeGroupSummary = {
    id: string;
    name: string;
    type: number;
};

type TmdbEpisodeGroupResponse = {
    groups?: { episodes?: TmdbSeasonEpisode[] }[];
};

const episodeImageCache = new BoundedPromiseCache<TmdbEpisode[]>();

function toEpisode(
    entry: TmdbSeasonEpisode,
    fallbackNumber?: number,
    seasonNumber?: number
): TmdbEpisode {
    const episodeNumber =
        entry.episode_number ??
        (entry.order != null ? entry.order + 1 : fallbackNumber ?? 0);

    const sNum = entry.season_number ?? seasonNumber ?? 1;

    return {
        number: fallbackNumber ?? episodeNumber,
        seasonNumber: sNum,
        episodeNumber,
        title: entry.name?.trim() || null,
        thumbnail: imageUrl(entry.still_path, "w342"),
    };
}

async function fetchTmdbSeasonEpisodes(
    showId: number,
    seasonNumber: number
): Promise<TmdbEpisode[]> {
    const response = await fetch(
        `${TMDB_API}/tv/${showId}/season/${seasonNumber}`,
        { headers: getTmdbHeaders(), next: { revalidate: 86400 } }
    );

    if (!response.ok) return [];

    const data: TmdbSeasonResponse = await response.json();

    return (data.episodes ?? []).map((entry) =>
        toEpisode(entry, undefined, seasonNumber)
    );
}

async function fetchTmdbEpisodeImages(
    title: string,
    year: number | null
): Promise<TmdbEpisode[]> {
    const show = await findTmdbShow(title, year);

    if (!show) return [];

    const detailsResponse = await fetch(
        `${TMDB_API}/tv/${show.id}`,
        { headers: getTmdbHeaders(), next: { revalidate: 86400 } }
    );

    if (!detailsResponse.ok) return [];

    const details: TmdbTvDetails = await detailsResponse.json();
    const realSeasons = (details.seasons ?? []).filter(
        (season) => season.season_number >= 1
    );

    // Single TMDB season → its episode numbers are already absolute.
    if (realSeasons.length <= 1) {
        return fetchTmdbSeasonEpisodes(
            show.id,
            realSeasons[0]?.season_number ?? 1
        );
    }

    // Multi-season → prefer a TMDB "Absolute" ordering episode group.
    const groupsResponse = await fetch(
        `${TMDB_API}/tv/${show.id}/episode_groups`,
        { headers: getTmdbHeaders(), next: { revalidate: 604800 } }
    );

    if (groupsResponse.ok) {
        const groups: TmdbEpisodeGroupSummary[] =
            (await groupsResponse.json()).results ?? [];

        const absoluteGroups = groups.filter((group) =>
            /absolute/i.test(group.name)
        );

        const absoluteGroup =
            absoluteGroups.find((group) =>
                /no special/i.test(group.name)
            ) ??
            absoluteGroups[0];

        if (absoluteGroup) {
            const groupResponse = await fetch(
                `${TMDB_API}/tv/episode_group/${absoluteGroup.id}`,
                {
                    headers: getTmdbHeaders(),
                    next: { revalidate: 86400 },
                }
            );

            if (groupResponse.ok) {
                const groupData: TmdbEpisodeGroupResponse =
                    await groupResponse.json();

                const flat = (groupData.groups ?? []).flatMap(
                    (subgroup) => subgroup.episodes ?? []
                );

                if (flat.length > 0) {
                    return flat.map((entry, index) =>
                        toEpisode(entry, index + 1)
                    );
                }
            }
        }
    }

    // Fallback: concatenate seasons in chronological order to build absolute numbering.
    const combined: TmdbEpisode[] = [];
    let offset = 0;

    for (const season of realSeasons) {
        const episodes = await fetchTmdbSeasonEpisodes(
            show.id,
            season.season_number
        );

        for (const episode of episodes) {
            combined.push({
                ...episode,
                number: offset + episode.episodeNumber,
            });
        }

        offset += season.episode_count || episodes.length;
    }

    return combined;
}

/**
 * Absolute-ordered per-episode metadata (title + still) for a series.
 * Empty array when TMDB has no match. Cached per title/year.
 */
export function getTmdbEpisodeImages(
    title: string,
    year: number | null
): Promise<TmdbEpisode[]> {
    const key = `${normalizeTitle(title)}:${year ?? ""}`;

    const cached = episodeImageCache.get(key);
    if (cached) return cached;

    const request = fetchTmdbEpisodeImages(title, year).catch(
        (error) => {
            episodeImageCache.delete(key);
            console.error(
                `TMDB episode images failed for "${title}":`,
                error
            );
            return [] as TmdbEpisode[];
        }
    );

    episodeImageCache.set(key, request);

    return request;
}
