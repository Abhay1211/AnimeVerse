import { NextResponse } from "next/server";
import {
    countFranchiseSeasons,
    mapAniListAnime,
    type AniListAnime,
} from "../../../data/anime";
import { getTmdbArtwork } from "../../../lib/tmdb";

const ANILIST_API = "https://graphql.anilist.co";

/* ------------------------------------------------------------------
   FRANCHISE SEASON CHAIN
   AniList `relations` only exposes DIRECTLY adjacent entries, so a
   mid-chain season (e.g. Mushoku Tensei S3) can't see S1 from a single
   response. We walk the prequel/sequel graph (TV / TV_SHORT only) in a
   few batched, day-cached requests to get the full chain, then count
   distinct seasons from it (split cours fold together).
   ------------------------------------------------------------------ */

const TV_CHAIN_FORMATS = new Set(["TV", "TV_SHORT"]);
const CHAIN_RELATIONS = new Set(["PREQUEL", "SEQUEL"]);

const chainQuery = `
    query ($ids: [Int]) {
        Page(perPage: 50) {
            media(id_in: $ids, type: ANIME) {
                id
                format
                episodes
                seasonYear
                title {
                    romaji
                    english
                }
                relations {
                    edges {
                        relationType
                        node {
                            id
                            format
                        }
                    }
                }
            }
        }
    }
`;

type ChainMedia = {
    id: number;
    format: string | null;
    episodes: number | null;
    seasonYear: number | null;
    title: { romaji: string | null; english: string | null };
    relations: {
        edges: {
            relationType: string;
            node: { id: number; format: string | null };
        }[];
    };
};

type ChainEntry = {
    id: number;
    title: string;
    type: string | null;
    episodes: number | null;
    seasonYear: number | null;
};

async function walkFranchiseChain(
    rootId: number
): Promise<ChainEntry[]> {
    const known = new Map<number, ChainMedia>();
    let frontier: number[] = [rootId];
    let batches = 0;

    while (
        frontier.length > 0 &&
        known.size < 14 &&
        batches < 6
    ) {
        batches += 1;

        const ids = frontier.filter((id) => !known.has(id));
        if (ids.length === 0) break;

        const response = await fetch(ANILIST_API, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "User-Agent": "AnimeVerse",
            },
            body: JSON.stringify({
                query: chainQuery,
                variables: { ids },
            }),
            next: { revalidate: 86400 },
        });

        const json = await response.json();
        const media: ChainMedia[] =
            json?.data?.Page?.media ?? [];

        const nextFrontier: number[] = [];

        for (const item of media) {
            known.set(item.id, item);

            for (const edge of item.relations.edges) {
                // Traverse through EVERY prequel/sequel hop, not just TV
                // ones. AniList's own relation graph often threads a
                // SPECIAL/OVA "bridge" entry directly between two TV seasons
                // (e.g. Darker than Black S1 -> a 2008 one-shot special ->
                // another special -> Darker than Black S2). Stopping the
                // walk at the first non-TV node made the real next season
                // undiscoverable and, since the walk feeds the watch page's
                // season chain, `getSources` calls, and provider
                // resolution, sent providers the bridge special's AniList id
                // instead of the real season's — the special often isn't in
                // a provider's catalogue at all even though the real season
                // is (confirmed live against MegaPlay for this exact
                // franchise). Format filtering still applies to what's
                // COUNTED as a season below; only traversal is unrestricted.
                if (
                    CHAIN_RELATIONS.has(edge.relationType) &&
                    !known.has(edge.node.id)
                ) {
                    nextFrontier.push(edge.node.id);
                }
            }
        }

        frontier = nextFrontier;
    }

    return [...known.values()]
        .filter((item) =>
            TV_CHAIN_FORMATS.has(
                (item.format || "").toUpperCase()
            )
        )
        .sort(
            (a, b) =>
                (a.seasonYear ?? 0) - (b.seasonYear ?? 0)
        )
        .map((item) => ({
            id: item.id,
            title:
                item.title.english ||
                item.title.romaji ||
                "",
            type: item.format,
            episodes: item.episodes,
            seasonYear: item.seasonYear,
        }));
}

const query = `
    query ($id: Int) {
        Media(id: $id, type: ANIME) {
            id

            title {
                romaji
                english
                native
            }

            description

            startDate {
                year
                month
                day
            }

            endDate {
                year
                month
                day
            }

            episodes
            format
            status
            duration
            averageScore
            popularity
            genres

            season
            seasonYear

            synonyms
            source
            countryOfOrigin
            isAdult

            coverImage {
                large
            }

            bannerImage

            trailer {
                id
                site
            }

            studios {
                nodes {
                    name
                }
            }

            studioCredits: studios {
                edges {
                    isMain
                    node {
                        name
                    }
                }
            }

            nextAiringEpisode {
                episode
                airingAt
                timeUntilAiring
            }

            characters(sort: [ROLE, RELEVANCE], perPage: 8) {
                edges {
                    role

                    node {
                        id

                        name {
                            full
                        }

                        image {
                            large
                            medium
                        }
                    }

                    voiceActors(language: JAPANESE) {
                        id

                        name {
                            full
                        }

                        image {
                            large
                            medium
                        }

                        languageV2
                    }
                }
            }

            staff(sort: [RELEVANCE], perPage: 6) {
                edges {
                    role

                    node {
                        id

                        name {
                            full
                        }

                        image {
                            large
                            medium
                        }
                    }
                }
            }

            streamingEpisodes {
                title
                thumbnail
            }

            relations {
                edges {
                    relationType

                    node {
                        id

                        title {
                            romaji
                            english
                            native
                        }

                        coverImage {
                            large
                        }

                        bannerImage
                        format
                        status
                        type
                        episodes
                        season
                        seasonYear
                        averageScore
                    }
                }
            }

            recommendations(
                sort: RATING_DESC
                perPage: 12
            ) {
                nodes {
                    mediaRecommendation {
                        id

                        title {
                            romaji
                            english
                        }

                        format

                        coverImage {
                            large
                        }
                    }
                }
            }
        }
    }
`;

export async function GET(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const animeId = Number(id);

        if (!Number.isInteger(animeId)) {
            return NextResponse.json(
                { error: "Invalid anime ID" },
                { status: 400 }
            );
        }

        const response = await fetch(ANILIST_API, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                query,
                variables: {
                    id: animeId,
                },
            }),
            next: {
                revalidate: 3600,
            },
        });

        const result = await response.json();

        if (!response.ok || result.errors) {
            console.error(
                "AniList GraphQL errors:",
                result.errors
            );

            return NextResponse.json(
                {
                    error:
                        result.errors?.[0]?.message ||
                        "AniList request failed",
                },
                { status: 500 }
            );
        }

        if (!result.data?.Media) {
            return NextResponse.json(
                { error: "Anime not found" },
                { status: 404 }
            );
        }

        const anime: AniListAnime = result.data.Media;

        const mappedAnime = mapAniListAnime(anime);

        // TMDB artwork and the franchise season-chain walk are independent
        // of each other (the chain only needs `animeId`, not the mapped
        // anime/artwork) — they used to run one after the other, doubling
        // this route's worst-case latency for no reason. Run them
        // concurrently instead; each keeps its own try/catch so either one
        // failing still degrades gracefully without affecting the other or
        // failing the request, exactly as before.
        const [artworkResult, chainResult] = await Promise.all([
            // TMDB supplies the wide cinematic backdrop + the stylised text
            // logo, which AniList doesn't have. The poster stays AniList
            // `coverImage` so the detail page matches every anime card.
            getTmdbArtwork(mappedAnime.title, mappedAnime.year).catch(
                (error) => {
                    console.error("TMDB artwork error:", error);
                    return null;
                }
            ),

            // Real franchise season count + the full multi-hop season chain,
            // both from the same walked prequel/sequel graph — the watch
            // page's Seasons selector uses the chain so a mid-franchise
            // entry (e.g. Tokyo Revengers S2) still sees every other season,
            // not just its one-hop AniList relations.
            walkFranchiseChain(animeId).catch((error) => {
                console.error("Season chain walk error:", error);
                return null;
            }),
        ]);

        if (artworkResult) {
            mappedAnime.banner =
                artworkResult.banner ?? mappedAnime.banner;

            mappedAnime.logo = artworkResult.logo ?? null;
        }

        if (chainResult) {
            mappedAnime.totalSeasons =
                countFranchiseSeasons(chainResult);

            const rootYear = mappedAnime.seasonYear;
            mappedAnime.seasonChain = chainResult
                .filter((node) => node.id !== animeId)
                .map((node) => ({
                    id: String(node.id),
                    title: node.title,
                    type: node.type,
                    episodes: node.episodes,
                    seasonYear: node.seasonYear,
                    relationType:
                        rootYear != null &&
                        node.seasonYear != null &&
                        node.seasonYear < rootYear
                            ? "PREQUEL"
                            : "SEQUEL",
                }));
        }

        return NextResponse.json(mappedAnime);
    } catch (error) {
        console.error("AniList anime detail error:", error);

        return NextResponse.json(
            { error: "Failed to fetch anime" },
            { status: 500 }
        );
    }
}