export type Anime = {
    id: string;
    title: string;
    nativeTitle: string;
    description: string;

    year: number | null;
    episodes: number | null;
    type: string;

    poster: string;
    banner: string | null;
    logo: string | null;

    genres: string[];
    score: number | null;

    // Detail / catalogue data
    idMal: number | null;
    popularity: number | null;
    season: string | null;
    seasonYear: number | null;

    startDate: {
        year: number | null;
        month: number | null;
        day: number | null;
    } | null;

    endDate: {
        year: number | null;
        month: number | null;
        day: number | null;
    } | null;

    status: string | null;
    duration: number | null;

    studios: string[];

    /**
     * Same underlying AniList `studios` connection as `studios`, split by
     * its edge-level `isMain` flag — only populated by the anime-detail
     * route (list/browse/search queries don't request the edges shape, so
     * this stays `[]` there). `studios` above is left untouched (still every
     * company AniList lists, main or not) so nothing that already reads it
     * (AnimeCard, AnimeRow, the hover preview) is affected.
     */
    mainStudios: string[];
    producers: string[];

    synonyms: string[];
    source: string | null;
    countryOfOrigin: string | null;
    isAdult: boolean;

    characters: AnimeCharacter[];
    staff: AnimeStaffMember[];

    nextAiringEpisode: {
        episode: number;
        airingAt: number;
        timeUntilAiring: number;
    } | null;

    /**
     * YouTube video id for this anime's trailer, or null when AniList has
     * none / has one from a site other than YouTube. Sourced from AniList's
     * own `Media.trailer` field — never fetched separately per-card.
     */
    trailerId: string | null;

    // Recommended / related media
    recommendations: AnimeRecommendation[];
    relatedMedia: AnimeRelatedMedia[];

    // Per-episode metadata (AniList streamingEpisodes → Crunchyroll listings).
    // Coverage varies per title: full, partial, or empty.
    streamingEpisodes: StreamingEpisode[];

    /**
     * Distinct TV seasons in this anime's franchise. Only the anime-detail
     * API populates this (it walks the AniList prequel/sequel chain); list
     * endpoints leave it undefined.
     */
    totalSeasons?: number;

    /**
     * The full, multi-hop TV season chain (every PREQUEL/SEQUEL-connected TV
     * entry reachable from this one, not just AniList's directly-adjacent
     * `relatedMedia`). Only the anime-detail API populates this — it reuses
     * the same walk as `totalSeasons`. `buildWatchStructure` prefers this
     * over `relatedMedia` when present, and falls back to the one-hop
     * `relatedMedia` relations otherwise (e.g. if the walk failed).
     */
    seasonChain?: SeasonChainNode[];
};

/** One node of `Anime.seasonChain` — shaped like `AnimeRelatedMedia` so
 *  `buildWatchStructure`'s season-chain loop can read either the same way. */
export type SeasonChainNode = {
    id: string;
    title: string;
    type: string | null;
    episodes: number | null;
    seasonYear: number | null;
    relationType: string;
};

export type StreamingEpisode = {
    /** Episode number parsed from the listing title. */
    number: number;
    /** Episode name without the "Episode N -" prefix. */
    title: string;
    thumbnail: string | null;
};

export type AnimeRecommendation = {
    id: string;
    title: string;
    poster: string;
    type: string | null;
};

export type AnimeCharacter = {
    id: string;
    name: string;
    image: string | null;
    /** AniList `MediaCharacter.role`: MAIN / SUPPORTING / BACKGROUND. */
    role: string;
    voiceActor: {
        id: string;
        name: string;
        image: string | null;
        /** e.g. "Japanese" — omitted when AniList doesn't report one. */
        language: string | null;
    } | null;
};

export type AnimeStaffMember = {
    id: string;
    name: string;
    image: string | null;
    role: string;
};

export type AnimeRelatedMedia = {
    id: string;
    title: string;
    nativeTitle: string;
    poster: string;
    type: string | null;
    duration: string | null;
    episodes: number | null;
    seasonYear: number | null;
    quality: string | null;
    sub: number | null;
    dub: number | null;
    relationType: string;
};

export type AniListAnime = {
    id: number;
    idMal: number | null;

    title: {
        romaji: string | null;
        english: string | null;
        native: string | null;
    };

    description: string | null;

    startDate: {
        year: number | null;
        month: number | null;
        day: number | null;
    };

    endDate: {
        year: number | null;
        month: number | null;
        day: number | null;
    };

    episodes: number | null;
    status: string | null;
    format: string | null;

    genres: string[];

    averageScore: number | null;
    popularity: number | null;

    season: string | null;
    seasonYear: number | null;

    duration: number | null;

    synonyms?: string[];
    source?: string | null;
    countryOfOrigin?: string | null;
    isAdult?: boolean | null;

    coverImage: {
        large: string;
        extraLarge?: string | null;
    };

    bannerImage: string | null;

    trailer?: {
        id: string | null;
        site: string | null;
    } | null;

    studios: {
        nodes: {
            name: string;
        }[];
    };

    /**
     * Same `studios` connection, requested a second time (aliased) with its
     * edge-level `isMain` flag — only present on the anime-detail route's
     * query. `studios` above stays the plain `nodes` shape every other route
     * already requests, untouched.
     */
    studioCredits?: {
        edges: {
            isMain: boolean;
            node: { name: string };
        }[];
    };

    characters?: {
        edges: {
            role: string;

            node: {
                id: number;
                name: { full: string | null };
                image: { large: string | null; medium: string | null };
            };

            voiceActors: {
                id: number;
                name: { full: string | null };
                image: { large: string | null; medium: string | null };
                languageV2: string | null;
            }[];
        }[];
    };

    staff?: {
        edges: {
            role: string | null;

            node: {
                id: number;
                name: { full: string | null };
                image: { large: string | null; medium: string | null };
            };
        }[];
    };

    nextAiringEpisode: {
        episode: number;
        airingAt: number;
        timeUntilAiring: number;
    } | null;

    streamingEpisodes?: {
        title: string | null;
        thumbnail: string | null;
    }[];

    recommendations?: {
        nodes: {
            mediaRecommendation: {
                id: number;

                title: {
                    romaji: string | null;
                    english: string | null;
                };

                format: string | null;

                coverImage: {
                    large: string;
                };
            } | null;
        }[];
    };
    relations?: {
        edges: {
            relationType: string;

            node: {
                id: number;

                title: {
                    romaji: string | null;
                    english: string | null;
                    native: string | null;
                };

                type: string | null;

                format: string | null;

                episodes: number | null;

                duration: number | null;

                season: string | null;

                seasonYear: number | null;

                coverImage: {
                    large: string;
                };

                bannerImage: string | null;
            };
        }[];
    };
};


/** Parse an AniList streamingEpisodes entry ("Episode 12 - Some Title"). */
function parseStreamingEpisode(entry: {
    title: string | null;
    thumbnail: string | null;
}): StreamingEpisode | null {
    const raw = (entry.title || "").trim();
    const match = raw.match(/^episode\s+(\d+)\s*(?:[-–—:.]\s*)?(.*)$/i);

    if (!match) return null;

    const number = Number(match[1]);
    const title = match[2].trim();

    return {
        number,
        title: title || `Episode ${number}`,
        thumbnail: entry.thumbnail || null,
    };
}

export function mapAniListAnime(anime: AniListAnime): Anime {
    return {
        id: String(anime.id),

        title:
            anime.title.english ||
            anime.title.romaji ||
            anime.title.native ||
            "Unknown",

        nativeTitle: anime.title.native || "",

        description: anime.description || "",

        year: anime.startDate.year,

        // AniList only fills `episodes` once a run has a known total, so
        // long-running shows (One Piece, …) report null. When the series is
        // still airing we fall back to the count aired so far — a real,
        // uncapped number — rather than showing nothing.
        episodes:
            anime.episodes ??
            (anime.nextAiringEpisode
                ? Math.max(
                      0,
                      anime.nextAiringEpisode.episode - 1
                  )
                : null),

        type: anime.format || "TV",

        poster:
            anime.coverImage.extraLarge ||
            anime.coverImage.large,

        banner: anime.bannerImage,

        // TMDB fills this in later.
        logo: null,

        trailerId:
            anime.trailer?.site === "youtube" && anime.trailer.id
                ? anime.trailer.id
                : null,

        genres: anime.genres,

        score: anime.averageScore,

        idMal: anime.idMal,

        popularity: anime.popularity,

        season: anime.season,

        seasonYear: anime.seasonYear,

        startDate: anime.startDate,

        endDate: anime.endDate,

        nextAiringEpisode: anime.nextAiringEpisode,

        status: anime.status ?? null,

        duration: anime.duration ?? null,

        studios:
            anime.studios?.nodes.map(
                (studio) => studio.name
            ) ?? [],

        mainStudios:
            anime.studioCredits?.edges
                .filter((edge) => edge.isMain)
                .map((edge) => edge.node.name) ?? [],

        producers:
            anime.studioCredits?.edges
                .filter((edge) => !edge.isMain)
                .map((edge) => edge.node.name) ?? [],

        synonyms: anime.synonyms ?? [],

        source: anime.source ?? null,

        countryOfOrigin: anime.countryOfOrigin ?? null,

        isAdult: anime.isAdult ?? false,

        characters:
            anime.characters?.edges.map((edge) => {
                const voiceActor = edge.voiceActors?.[0];

                return {
                    id: String(edge.node.id),
                    name: edge.node.name.full || "Unknown",
                    image:
                        edge.node.image.large ||
                        edge.node.image.medium ||
                        null,
                    role: edge.role,
                    voiceActor: voiceActor
                        ? {
                              id: String(voiceActor.id),
                              name: voiceActor.name.full || "Unknown",
                              image:
                                  voiceActor.image.large ||
                                  voiceActor.image.medium ||
                                  null,
                              language: voiceActor.languageV2 ?? null,
                          }
                        : null,
                };
            }) ?? [],

        staff:
            anime.staff?.edges
                .filter((edge) => edge.node.name.full)
                .map((edge) => ({
                    id: String(edge.node.id),
                    name: edge.node.name.full as string,
                    image:
                        edge.node.image.large ||
                        edge.node.image.medium ||
                        null,
                    role: edge.role || "",
                })) ?? [],

        recommendations:
            anime.recommendations?.nodes
                .map(
                    (item) =>
                        item.mediaRecommendation
                )
                .filter(
                    (
                        recommendation
                    ): recommendation is NonNullable<
                        typeof recommendation
                    > =>
                        recommendation !== null
                )
                .map((recommendation) => ({
                    id: String(recommendation.id),

                    title:
                        recommendation.title.english ||
                        recommendation.title.romaji ||
                        "Unknown",

                    poster:
                        recommendation.coverImage.large,

                    type: recommendation.format,
                })) ?? [],
        relatedMedia:
            anime.relations?.edges.map((relation) => ({
                id: String(relation.node.id),

                title:
                    relation.node.title.english ||
                    relation.node.title.romaji ||
                    relation.node.title.native ||
                    "Unknown",

                nativeTitle:
                    relation.node.title.native || "",

                poster: relation.node.coverImage.large,

                type: relation.node.format,

                duration: relation.node.duration
                    ? `${relation.node.duration}m`
                    : null,

                episodes: relation.node.episodes,

                seasonYear: relation.node.seasonYear ?? null,

                quality: null,

                sub: null,

                dub: null,
                relationType: relation.relationType,
            })) ?? [],

        streamingEpisodes: (anime.streamingEpisodes ?? [])
            .map(parseStreamingEpisode)
            .filter(
                (episode): episode is StreamingEpisode =>
                    episode !== null
            ),
    };
}

/* ============================================================
   WATCH STRUCTURE
   Normalises an anime + its AniList relations into the shape the
   watch page renders: real TV seasons, a separate movie list, and
   the episode count for the season being watched.

   Rules:
   - A "season" is the current entry plus any DIRECTLY related
     PREQUEL / SEQUEL entry whose AniList format is TV or TV_SHORT.
     AniList only exposes adjacent entries, so this is the local
     neighbourhood of the chain, not a recursive walk.
   - Season numbers come from the entries' own titles when every
     entry has an unambiguous number ("Season 3", "3rd Season",
     "Season III"); otherwise they are positional (1..N). A show
     with a single TV entry is therefore always "Season 1".
   - A MOVIE is never a season and never an episode. Franchise
     movies are collected into `movies`.
   - SPECIAL / OVA / MUSIC / MANGA / NOVEL relations are excluded
     from seasons, movies and the episode list.
   ============================================================ */

export type WatchSeason = {
    seasonNumber: number;
    id: string;
    title: string;
    label: string;
    format: string;
    episodeCount: number | null;
    isCurrent: boolean;
};

export type WatchMovie = {
    id: string;
    title: string;
    poster: string;
};

export type WatchStructure = {
    seasons: WatchSeason[];
    movies: WatchMovie[];
    currentSeasonNumber: number;
    currentIsMovie: boolean;
    /** Episodes for the season currently being watched. */
    episodeCount: number;
    totalSeasons: number;
};

const TV_SEASON_FORMATS = new Set(["TV", "TV_SHORT"]);
const SEASON_CHAIN_RELATIONS = new Set(["PREQUEL", "SEQUEL"]);
const MOVIE_RELATIONS = new Set([
    "PREQUEL",
    "SEQUEL",
    "SIDE_STORY",
    "PARENT",
    "SUMMARY",
    "ALTERNATIVE",
]);

const ROMAN: Record<string, number> = {
    i: 1,
    ii: 2,
    iii: 3,
    iv: 4,
    v: 5,
    vi: 6,
    vii: 7,
    viii: 8,
    ix: 9,
    x: 10,
};

/** Extract an explicit season number from an AniList title, or null. */
function seasonNumberFromTitle(title: string): number | null {
    if (!title) return null;
    const t = ` ${title.toLowerCase()} `;

    const nth = t.match(/(\d+)(?:st|nd|rd|th)\s+season/);
    if (nth) return Number(nth[1]);

    const digits = t.match(/season\s+(\d+)/);
    if (digits) return Number(digits[1]);

    const ordinals: [RegExp, number][] = [
        [/first\s+season/i, 1],
        [/second\s+season/i, 2],
        [/third\s+season/i, 3],
        [/fourth\s+season/i, 4],
        [/fifth\s+season/i, 5],
        [/sixth\s+season/i, 6],
        [/2nd\s+season/i, 2],
        [/3rd\s+season/i, 3],
        [/4th\s+season/i, 4],
        [/5th\s+season/i, 5],
        [/6th\s+season/i, 6],
    ];
    for (const [re, num] of ordinals) {
        if (re.test(t)) return num;
    }

    const romanNamed = t.match(
        /season\s+(viii|vii|vi|iv|iii|ii|ix|x|v|i)\b/
    );
    if (romanNamed) return ROMAN[romanNamed[1]] ?? null;

    const romanTrailing = t.match(/\s(viii|vii|vi|iv|iii|ii|ix|x)\s*$/);
    if (romanTrailing) return ROMAN[romanTrailing[1].trim()] ?? null;

    return null;
}

/** Extract explicit part or cour marker from title (e.g. "Part 2", "Cour 2"). */
function extractPartMarker(title: string): string | null {
    const partMatch = title.match(/(?:part|cour)\s+(\d+|[ivx]+)/i);
    if (partMatch) return `Part ${partMatch[1].toUpperCase()}`;
    const ordPart = title.match(/(\d+(?:st|nd|rd|th)|first|second|third|final)\s+(?:part|cour)/i);
    if (ordPart) {
        const p = ordPart[1].toLowerCase();
        if (p === "first" || p === "1st") return "Part 1";
        if (p === "second" || p === "2nd") return "Part 2";
        if (p === "third" || p === "3rd") return "Part 3";
        if (p === "final") return "Final Part";
        return `Part ${ordPart[1]}`;
    }
    return null;
}

/** Canonical season clustering and part grouping. */
export function groupSeasonChain(
    chain: {
        id: string;
        title: string;
        format?: string | null;
        episodeCount?: number | null;
        seasonYear?: number | null;
    }[],
    currentAnimeId?: string
): { seasons: WatchSeason[]; totalSeasons: number } {
    if (!chain || chain.length === 0) {
        return { seasons: [], totalSeasons: 1 };
    }

    type Cluster = {
        seasonNumber: number;
        baseTitle: string;
        hasSplitPart: boolean;
        nodes: {
            id: string;
            title: string;
            format: string;
            episodeCount: number | null;
            seasonYear: number | null;
            part: string | null;
        }[];
    };

    const clusters: Cluster[] = [];
    let currentCluster: Cluster | null = null;

    for (const node of chain) {
        const parsedNum = seasonNumberFromTitle(node.title);
        const baseTitle = stripSeasonSplitMarkers(node.title).toLowerCase();
        const part = extractPartMarker(node.title);

        let belongsToCurrent = false;

        if (currentCluster) {
            // 1) Explicitly same season number (e.g. S3 and S3 Part 2 both have season 3)
            if (parsedNum != null && currentCluster.seasonNumber === parsedNum) {
                belongsToCurrent = true;
            }
            // 2) Shares the same stripped base title (e.g. "attack on titan final season" and "attack on titan final season part 2")
            else if (baseTitle === currentCluster.baseTitle) {
                belongsToCurrent = true;
            }
            // 3) Has an explicit part marker following an entry in the same cluster
            else if (part && parsedNum == null && currentCluster.hasSplitPart) {
                belongsToCurrent = true;
            }
        }

        if (belongsToCurrent && currentCluster) {
            currentCluster.nodes.push({
                id: String(node.id),
                title: node.title,
                format: node.format || "TV",
                episodeCount: node.episodeCount ?? null,
                seasonYear: node.seasonYear ?? null,
                part,
            });
        } else {
            const nextSeasonNumber: number =
                parsedNum != null
                    ? parsedNum
                    : clusters.length > 0
                    ? clusters[clusters.length - 1].seasonNumber + 1
                    : 1;

            currentCluster = {
                seasonNumber: nextSeasonNumber,
                baseTitle,
                hasSplitPart: Boolean(part),
                nodes: [
                    {
                        id: String(node.id),
                        title: node.title,
                        format: node.format || "TV",
                        episodeCount: node.episodeCount ?? null,
                        seasonYear: node.seasonYear ?? null,
                        part,
                    },
                ],
            };
            clusters.push(currentCluster);
        }
    }

    const totalSeasons = Math.max(1, clusters.length);
    const seasons: WatchSeason[] = [];

    for (const cluster of clusters) {
        const isMultiPart = cluster.nodes.length > 1;
        cluster.nodes.forEach((node, nodeIdx) => {
            let label: string;
            const lowerTitle = node.title.toLowerCase();
            const isFinal = lowerTitle.includes("final season");

            if (isMultiPart) {
                const partLabel = node.part || `Part ${nodeIdx + 1}`;
                if (isFinal) {
                    label = `Final Season ${partLabel}`;
                } else {
                    label = `Season ${cluster.seasonNumber} ${partLabel}`;
                }
            } else {
                if (isFinal) {
                    label = "Final Season";
                } else {
                    label = `Season ${cluster.seasonNumber}`;
                }
            }

            seasons.push({
                seasonNumber: cluster.seasonNumber,
                id: node.id,
                title: node.title,
                label,
                format: node.format,
                episodeCount: node.episodeCount,
                isCurrent: currentAnimeId ? node.id === currentAnimeId : false,
            });
        });
    }

    return { seasons, totalSeasons };
}

export function buildWatchStructure(anime: Anime): WatchStructure {
    const currentFormat = (anime.type || "TV").toUpperCase();
    const currentIsMovie = currentFormat === "MOVIE";

    const airedFallback = anime.nextAiringEpisode
        ? anime.nextAiringEpisode.episode - 1
        : 0;

    // --- Franchise movies (never episodes, never seasons) ---
    const movies: WatchMovie[] = [];
    const seenMovie = new Set<string>();

    for (const related of anime.relatedMedia) {
        if ((related.type || "").toUpperCase() !== "MOVIE") continue;
        if (!MOVIE_RELATIONS.has(related.relationType)) continue;
        if (seenMovie.has(related.id)) continue;

        seenMovie.add(related.id);
        movies.push({
            id: related.id,
            title: related.title,
            poster: related.poster,
        });
    }

    if (currentIsMovie) {
        return {
            seasons: [],
            movies,
            currentSeasonNumber: 0,
            currentIsMovie: true,
            episodeCount: 1,
            totalSeasons: 1,
        };
    }

    // --- TV season chain (current + adjacent TV prequels/sequels) ---
    type ChainNode = {
        id: string;
        title: string;
        format: string;
        episodeCount: number | null;
        seasonYear: number | null;
    };

    // Only seed the chain with the entry being viewed when it's itself a
    // real TV season. AniList's prequel/sequel graph often threads a
    // SPECIAL/OVA "bridge" entry directly between two TV seasons (see the
    // walk in the anime-detail route) — if a user lands on one of those
    // bridge entries directly (search, recommendations, related media) it
    // must not be numbered as if it were the next season: that mislabels
    // real content as "Season N" and can silently point episode/provider
    // resolution at an entry providers don't carry under that numbering.
    const currentIsSeason = TV_SEASON_FORMATS.has(currentFormat);

    const chain: ChainNode[] = currentIsSeason
        ? [
              {
                  id: anime.id,
                  title: anime.title,
                  format: currentFormat,
                  episodeCount: anime.episodes,
                  seasonYear: anime.seasonYear,
              },
          ]
        : [];

    // Prefer the full multi-hop chain the anime-detail API walks (so a
    // mid-franchise entry like Tokyo Revengers S2 still sees S1 and S3);
    // fall back to AniList's directly-adjacent `relatedMedia` relations —
    // the only thing available anywhere the walk hasn't run or failed.
    const seasonSource: { id: string; title: string; type: string | null; episodes: number | null; seasonYear: number | null; relationType: string }[] =
        anime.seasonChain && anime.seasonChain.length > 0
            ? anime.seasonChain
            : anime.relatedMedia;

    for (const related of seasonSource) {
        if (!SEASON_CHAIN_RELATIONS.has(related.relationType)) continue;
        if (
            !TV_SEASON_FORMATS.has((related.type || "").toUpperCase())
        )
            continue;
        if (chain.some((node) => node.id === related.id)) continue;

        chain.push({
            id: related.id,
            title: related.title,
            format: (related.type || "TV").toUpperCase(),
            episodeCount: related.episodes,
            seasonYear: related.seasonYear,
        });
    }

    // Chronological order, root included — no special-cased "root always
    // between prequels and sequels" bucket. That used to bite same-year
    // split-cour entries (e.g. a "Part 2" airing the same year as the root):
    // the root's own seasonYear ties with a same-year sibling, and without a
    // real position in the sort it could jump ahead of a sibling that
    // narratively/chronologically comes first.
    chain.sort((a, b) => {
        if (
            a.seasonYear &&
            b.seasonYear &&
            a.seasonYear !== b.seasonYear
        )
            return a.seasonYear - b.seasonYear;
        return a.title.localeCompare(b.title);
    });

    const { seasons, totalSeasons } = groupSeasonChain(chain, anime.id);
    const current = seasons.find((season) => season.isCurrent);

    return {
        seasons,
        movies,
        // `0` is the sentinel for "not a numbered TV season" — the entry
        // being viewed is a SPECIAL/OVA bridging two real seasons. It's
        // still fully watchable (real AniList id, real episode(s)); it just
        // isn't entitled to a season slot it would otherwise misrepresent.
        currentSeasonNumber: currentIsSeason
            ? current?.seasonNumber ?? 1
            : 0,
        currentIsMovie: false,
        episodeCount: Math.max(
            anime.episodes ?? 0,
            airedFallback,
            0
        ),
        totalSeasons,
    };
}

/* ============================================================
   DISPLAY / DERIVED-VALUE HELPERS
   Single source of truth for how AniList numbers become UI text.
   ============================================================ */

/**
 * AniList `Media.averageScore` is a 0–100 integer. Anime Verse shows an
 * out-of-10 rating: `84 → "8.4"`, `90 → "9.0"`. Returns `null` when there is
 * no score so the caller can hide the badge.
 */
export function formatScore(
    score: number | null | undefined
): string | null {
    if (score == null || Number.isNaN(score)) return null;
    return (score / 10).toFixed(1);
}

/**
 * Card / list metadata line built from the anime's real values:
 *   TV      + 14   → "TV · 14 EP"
 *   MOVIE   + 1    → "MOVIE"           (movies never show an episode count)
 *   TV      + null → "TV"
 *   OVA     + 4    → "OVA · 4 EP"
 *
 * `episodes` is always AniList `Media.episodes` (the anime's own total, which
 * can legitimately be 1000+); it is never a pagination total or page size.
 */
export function formatEpisodeMeta(
    format: string | null | undefined,
    episodes: number | null | undefined
): string {
    const label = format || "";
    const isMovie = label.toUpperCase() === "MOVIE";

    if (isMovie || episodes == null || episodes < 1) {
        return label;
    }

    return label ? `${label} · ${episodes} EP` : `${episodes} EP`;
}

/** Strip split-cour markers so "… Season 2 Part 2" / "… Cour 2" fold onto their base. */
function stripSeasonSplitMarkers(title: string): string {
    return title
        .replace(
            /\s*[-–—:]?\s*(?:part|cour|kai)\s+(?:\d+|i{1,3}|iv|vi{0,3}|v)\b.*$/i,
            ""
        )
        .replace(
            /\s*(?:\d+(?:st|nd|rd|th)|first|second|third|final)\s+(?:part|cour)\b.*$/i,
            ""
        )
        .replace(/\s*[-–—:]\s*$/, "")
        .trim();
}

/**
 * How many distinct TV seasons a franchise has, given the walked
 * prequel/sequel chain (TV / TV_SHORT entries, ordered by year).
 *
 *   - entries with an explicit "Season N" / "Nth Season" group by N
 *     → "Season 2" and "Season 2 Part 2" count once
 *   - unnumbered entries cluster with their adjacent split parts
 *     → "The Final Season" + "… Part 2" + "… Part 3" count once
 *     → a plain "S1" and a plain "S2" (both unnumbered) still count twice
 *
 * Handles One Piece (1), Mushoku Tensei (3), Re:ZERO (3) correctly and
 * never hardcodes a number.
 */
export function countFranchiseSeasons(
    chain: {
        id?: string | number;
        title: string;
        type?: string | null;
        episodes?: number | null;
        seasonYear?: number | null;
    }[]
): number {
    if (!chain || chain.length === 0) return 1;
    const normalized = chain.map((n) => ({
        id: String(n.id ?? ""),
        title: n.title,
        format: n.type ?? "TV",
        episodeCount: n.episodes ?? null,
        seasonYear: n.seasonYear ?? null,
    }));
    return groupSeasonChain(normalized).totalSeasons;
}
