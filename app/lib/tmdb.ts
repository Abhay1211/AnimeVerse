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

const artworkCache = new Map<string, Promise<TmdbArtwork>>();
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

    const franchiseBase = withoutSeason
        .split(/\s*:\s*/)[0]
        .split(/\s+-\s+/)[0]
        .trim();

    return [title.trim(), withoutSeason, franchiseBase].filter(
        (variant, index, variants) =>
            variant.length > 0 &&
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
    for (const [index, queryTitle] of titleVariants(title).entries()) {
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
        const normalizedTitle = normalizeTitle(queryTitle);

        const exactTitleMatch = searchData.results.find((result) => {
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
            const yearMatch = searchData.results.find((result) =>
                result.first_air_date?.startsWith(String(year))
            );

            if (yearMatch) return yearMatch;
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
   TRAILER FALLBACK
   AniList's own `Media.trailer` is the primary trailer source
   (resolved in app/data/anime.ts, no fetch needed). Some anime —
   especially upcoming/NOT_YET_RELEASED titles — have no AniList
   trailer at all. TMDB (already integrated here for banner/logo
   artwork) also carries a YouTube trailer key on most shows via its
   `/videos` endpoint, so it's the fallback source rather than
   reaching for a new, unrelated API.
   ============================================================ */

type TmdbVideo = {
    key: string;
    site: string;
    type: string;
    official?: boolean;
};

type TmdbVideosResponse = {
    results?: TmdbVideo[];
};

/** Best-first: an official trailer, then any trailer, then a teaser. */
function trailerRank(video: TmdbVideo): number {
    if (video.type === "Trailer" && video.official) return 0;
    if (video.type === "Trailer") return 1;
    if (video.type === "Teaser") return 2;
    return 3;
}

async function fetchTmdbTrailerId(
    title: string,
    year: number | null
): Promise<string | null> {
    const show = await findTmdbShow(title, year);
    if (!show) return null;

    const response = await fetch(
        `${TMDB_API}/tv/${show.id}/videos?language=en-US`,
        {
            headers: getTmdbHeaders(),
            next: { revalidate: 86400 },
        }
    );

    if (!response.ok) return null;

    const data: TmdbVideosResponse = await response.json();

    const youtubeVideos = (data.results ?? []).filter(
        (video) => video.site === "YouTube" && video.key
    );

    const best = [...youtubeVideos].sort(
        (a, b) => trailerRank(a) - trailerRank(b)
    )[0];

    return best?.key ?? null;
}

const trailerCache = new Map<string, Promise<string | null>>();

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

    const request = fetchTmdbTrailerId(title, year).catch((error) => {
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
    title: string | null;
    thumbnail: string | null;
};

type TmdbSeasonEpisode = {
    episode_number?: number;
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

const episodeImageCache = new Map<string, Promise<TmdbEpisode[]>>();

function toEpisode(
    entry: TmdbSeasonEpisode,
    fallbackNumber?: number
): TmdbEpisode {
    const number =
        entry.episode_number ??
        (entry.order != null ? entry.order + 1 : fallbackNumber ?? 0);

    return {
        number,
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

    return (data.episodes ?? []).map((entry) => toEpisode(entry));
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
            absoluteGroups[0] ??
            groups.find((group) => group.type === 2);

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

    // Fallback: concatenate seasons in order to build absolute numbering.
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
                number: offset + episode.number,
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
