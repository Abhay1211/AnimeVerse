import { NextResponse } from "next/server";
import {
    mapAniListAnime,
    type Anime,
    type AniListAnime,
} from "../../../data/anime";
import { getTmdbArtwork } from "../../../lib/tmdb";
import { providers } from "../../../lib/providers";
import { isValidLogoUrl } from "../../../lib/logoValidation";

type AiringSchedule = {
    episode: number;
    airingAt: number;
    media: AniListAnime | null;
};

const ANILIST_API = "https://graphql.anilist.co";

/** How many featured anime the home hero carousel cycles through. */
const HERO_COUNT = 15;

/*
 * `getTmdbArtwork` (TMDB, falling back to TheTVDB when TMDB has no logo) can
 * chain up to ~9 sequential external requests per title in the worst case —
 * measured cold at 2s+ for a single anime. Every hero item runs this
 * concurrently via `Promise.all` below, so the ENTIRE /api/anime/home
 * response (all six rows, not just the hero) used to wait on whichever of
 * the 15 chains was slowest, even though only the hero actually needs this
 * data — the rows below already render straight from AniList's own
 * `coverImage`/`bannerImage` (see `mapAniListAnime`), no TMDB/TVDB involved.
 * Racing each lookup against a bound (falling back to AniList's own banner,
 * exactly like the existing catch-based fallback already does on an outright
 * failure) caps the worst case without touching the matching logic itself —
 * a slow item just keeps resolving in the background, warming
 * `artworkCache`/Next's fetch cache for the next load, same as any other
 * request that finishes after this one has already returned.
 */
const HERO_ARTWORK_TIMEOUT_MS = 2500;

function withTimeout<T>(
    promise: Promise<T>,
    ms: number,
    fallback: T
): Promise<T> {
    return new Promise((resolve) => {
        const timer = setTimeout(() => resolve(fallback), ms);

        promise.then(
            (value) => {
                clearTimeout(timer);
                resolve(value);
            },
            () => {
                clearTimeout(timer);
                resolve(fallback);
            }
        );
    });
}

const query = `
    query {
        topAiring: Page(page: 1, perPage: 50) {
            media(
                type: ANIME
                sort: POPULARITY_DESC
                status: RELEASING
                isAdult: false
            ) {
                id
                idMal
                title {
                    romaji
                    english
                    native
                }
                description
                startDate {
                    year
                }
                episodes
                format
                averageScore
                genres
                studios {
                    nodes {
                        name
                    }
                }
                coverImage {
                    extraLarge
                    large
                }
                bannerImage
                trailer {
                    id
                    site
                }
                nextAiringEpisode {
                    episode
                }
            }
        }

        mostPopular: Page(page: 1, perPage: 50) {
            media(
                type: ANIME
                sort: POPULARITY_DESC
                isAdult: false
            ) {
                id
                idMal
                title {
                    romaji
                    english
                    native
                }
                description
                startDate {
                    year
                }
                episodes
                format
                averageScore
                genres
                studios {
                    nodes {
                        name
                    }
                }
                coverImage {
                    large
                }
                bannerImage
                trailer {
                    id
                    site
                }
                nextAiringEpisode {
                    episode
                }
            }
        }

        mostFavorite: Page(page: 1, perPage: 50) {
            media(
                type: ANIME
                sort: FAVOURITES_DESC
                isAdult: false
            ) {
                id
                idMal
                title {
                    romaji
                    english
                    native
                }
                description
                startDate {
                    year
                }
                episodes
                format
                averageScore
                genres
                studios {
                    nodes {
                        name
                    }
                }
                coverImage {
                    large
                }
                bannerImage
                trailer {
                    id
                    site
                }
                nextAiringEpisode {
                    episode
                }
            }
        }

        recentlyAdded: Page(page: 1, perPage: 20) {
            media(
                type: ANIME
                sort: START_DATE_DESC
                status_in: [RELEASING, FINISHED, CANCELLED]
                isAdult: false
            ) {
                id
                idMal
                title {
                    romaji
                    english
                    native
                }
                description
                startDate {
                    year
                }
                episodes
                format
                averageScore
                genres
                studios {
                    nodes {
                        name
                    }
                }
                coverImage {
                    large
                }
                bannerImage
                trailer {
                    id
                    site
                }
                nextAiringEpisode {
                    episode
                }
            }
        }

        topUpcoming: Page(page: 1, perPage: 20) {
            media(
                type: ANIME
                sort: POPULARITY_DESC
                status: NOT_YET_RELEASED
                isAdult: false
            ) {
                id
                idMal
                title {
                    romaji
                    english
                    native
                }
                description
                startDate {
                    year
                }
                episodes
                format
                averageScore
                genres
                studios {
                    nodes {
                        name
                    }
                }
                coverImage {
                    large
                }
                bannerImage
                trailer {
                    id
                    site
                }
                nextAiringEpisode {
                    episode
                }
            }
        }

        latestCompleted: Page(page: 1, perPage: 20) {
            media(
                type: ANIME
                sort: END_DATE_DESC
                status: FINISHED
                isAdult: false
            ) {
                id
                idMal
                title {
                    romaji
                    english
                    native
                }
                description
                startDate {
                    year
                }
                episodes
                format
                averageScore
                genres
                studios {
                    nodes {
                        name
                    }
                }
                coverImage {
                    large
                }
                bannerImage
                trailer {
                    id
                    site
                }
                nextAiringEpisode {
                    episode
                }
            }
        }

        latestEpisodes: Page(page: 1, perPage: 40) {
            airingSchedules(
                notYetAired: false
                sort: TIME_DESC
            ) {
                episode
                airingAt

                media {
                    id
                    idMal
                    title {
                        romaji
                        english
                        native
                    }
                    description
                    startDate {
                        year
                    }
                    episodes
                    format
                    averageScore
                    genres
                    isAdult
                    studios {
                        nodes {
                            name
                        }
                    }
                    coverImage {
                        large
                    }
                    bannerImage
                    trailer {
                        id
                        site
                    }
                    nextAiringEpisode {
                        episode
                    }
                    streamingEpisodes {
                        title
                        thumbnail
                    }
                }
            }
        }
    }
`;

export async function GET() {
    try {
        const response = await fetch(ANILIST_API, {
            method: "POST",

            headers: {
                "Content-Type": "application/json",
            },

            body: JSON.stringify({
                query,
            }),

            next: {
                revalidate: 3600,
            },
        });

        if (!response.ok) {
            throw new Error(
                `AniList request failed: ${response.status}`
            );
        }

        const result = await response.json();

        if (result.errors) {
            console.error(
                "AniList GraphQL errors:",
                result.errors
            );

            throw new Error(
                result.errors[0]?.message ||
                "AniList GraphQL request failed"
            );
        }

        const data = result.data;

        if (!data) {
            throw new Error("AniList returned no data");
        }

        const topAiring: AniListAnime[] =
            data.topAiring.media;

        const mostPopular: AniListAnime[] =
            data.mostPopular.media;

        const mostFavorite: AniListAnime[] =
            data.mostFavorite.media;

        const recentlyAdded: AniListAnime[] =
            data.recentlyAdded.media;

        const topUpcoming: AniListAnime[] =
            data.topUpcoming.media;

        const latestCompleted: AniListAnime[] =
            data.latestCompleted?.media ?? [];

        const airingSchedules: AiringSchedule[] =
            data.latestEpisodes?.airingSchedules ?? [];

        const mappedTopAiring = topAiring.map(mapAniListAnime);
        const mappedMostPopular = mostPopular.map(mapAniListAnime);
        const mappedMostFavorite = mostFavorite.map(mapAniListAnime);
        const mappedRecentlyAdded = recentlyAdded.map(mapAniListAnime);
        const mappedTopUpcoming = topUpcoming.map(mapAniListAnime);
        const mappedLatestCompleted =
            latestCompleted.map(mapAniListAnime);

        // "Latest Episodes": most recently aired episodes, one entry per
        // anime (keep the newest), enriched with the episode number and a
        // per-episode still when AniList exposes one.
        const providerCount = providers.length;
        const seenLatest = new Set<string>();

        const mappedLatestEpisodes = airingSchedules
            .filter((schedule): schedule is AiringSchedule & {
                media: AniListAnime;
            } => {
                if (!schedule.media) return false;

                // `airingSchedules` has no `isAdult` filter argument (unlike
                // the `media(...)` rows above), so this is filtered here
                // instead — still zero extra requests, just discarding rows
                // already returned by the one existing query.
                if (schedule.media.isAdult) return false;

                const id = String(schedule.media.id);

                if (seenLatest.has(id)) return false;

                seenLatest.add(id);
                return true;
            })
            .slice(0, 24)
            .map((schedule) => {
                const anime = mapAniListAnime(schedule.media);

                const still = anime.streamingEpisodes.find(
                    (episode) =>
                        episode.number === schedule.episode
                )?.thumbnail;

                return {
                    ...anime,
                    latestEpisode: schedule.episode,
                    airingAt: schedule.airingAt,
                    episodeThumbnail:
                        still ||
                        anime.banner ||
                        anime.poster,
                    providerCount,
                };
            });

        // The hero carousel requires a valid logo asset for every displayed anime.
        // We resolve artwork for candidates from mappedTopAiring, collecting only
        // anime with a verified, valid logo until HERO_COUNT (15) eligible anime
        // are gathered (or candidates are exhausted).
        const heroAnime: Anime[] = [];
        let candidateIndex = 0;

        while (
            heroAnime.length < HERO_COUNT &&
            candidateIndex < mappedTopAiring.length
        ) {
            const needed = HERO_COUNT - heroAnime.length;
            const batchSize = Math.max(needed, 5);
            const sliceEnd = Math.min(
                candidateIndex + batchSize,
                mappedTopAiring.length
            );
            const batch = mappedTopAiring.slice(candidateIndex, sliceEnd);
            candidateIndex = sliceEnd;

            const resolvedBatch = await Promise.all(
                batch.map(async (anime) => {
                    try {
                        const artwork = await withTimeout(
                            getTmdbArtwork(anime.title, anime.year),
                            HERO_ARTWORK_TIMEOUT_MS,
                            null
                        );

                        if (!artwork || !isValidLogoUrl(artwork.logo)) {
                            return null;
                        }

                        return {
                            ...anime,
                            // poster stays AniList coverImage.large
                            banner: artwork.banner ?? anime.banner,
                            logo: artwork.logo,
                        };
                    } catch (error) {
                        console.error(
                            `TMDB artwork failed for ${anime.title}:`,
                            error
                        );

                        return null;
                    }
                })
            );

            for (const item of resolvedBatch) {
                if (item && isValidLogoUrl(item.logo)) {
                    heroAnime.push(item);
                    if (heroAnime.length >= HERO_COUNT) break;
                }
            }
        }

        return NextResponse.json({
            heroAnime,
            latestEpisodes: mappedLatestEpisodes,
            topAiring: mappedTopAiring,
            mostPopular: mappedMostPopular,
            mostFavorite: mappedMostFavorite,
            latestCompleted: mappedLatestCompleted,
            recentlyAdded: mappedRecentlyAdded,
            topUpcoming: mappedTopUpcoming,
        });
    } catch (error) {
        console.error("AniList home API error:", error);

        return NextResponse.json(
            {
                error:
                    error instanceof Error
                        ? error.message
                        : "Failed to fetch homepage anime",
            },
            { status: 500 }
        );
    }
}
