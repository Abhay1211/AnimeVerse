import { NextResponse } from "next/server";
import {
    mapAniListAnime,
    type AniListAnime,
} from "../../../data/anime";
import { getAnimeCollection } from "../../../data/collections";

const ANILIST_API = "https://graphql.anilist.co";

// Same handful of `MediaSort` values the home-page rows already sort by
// (see /api/anime/home) — an allow-list rather than passing the raw `sort`
// query param straight into the GraphQL request. Anything else (missing,
// unrecognised) falls through to the query's own default (`POPULARITY_DESC`),
// preserving Browse's existing behavior.
const ALLOWED_SORTS = new Set([
    "POPULARITY_DESC",
    "FAVOURITES_DESC",
    "START_DATE_DESC",
]);

/*
 * AniList's `Page.pageInfo.total` is hard-capped and does not reflect the
 * active filters (it returns 5000 for every genre). To show a real genre
 * total we probe the first N result pages in a single aliased query and add
 * up what actually comes back — exact for result sets up to N*50, otherwise
 * reported as "N*50+".
 */
const COUNT_PROBE_PAGES = 20;
const COUNT_PROBE_PER_PAGE = 50;

const countQuery = `
    query (
        $search: String
        $genre: [String]
        $format: [MediaFormat]
        $status: MediaStatus
        $statusIn: [MediaStatus]
        $season: MediaSeason
        $seasonYear: Int
        $isAdult: Boolean
    ) {
        ${Array.from(
            { length: COUNT_PROBE_PAGES },
            (_, index) => `
        p${index + 1}: Page(page: ${index + 1}, perPage: ${COUNT_PROBE_PER_PAGE}) {
            media(
                type: ANIME
                search: $search
                genre_in: $genre
                format_in: $format
                status: $status
                status_in: $statusIn
                season: $season
                seasonYear: $seasonYear
                isAdult: $isAdult
                sort: POPULARITY_DESC
            ) {
                id
            }
        }`
        ).join("\n")}
    }
`;

let upstreamRateLimitReset = 0;

interface BrowseResultPayload {
    status: number;
    data: unknown;
    retryAfter?: number;
}

const inFlightBrowseRequests = new Map<string, Promise<BrowseResultPayload>>();

async function probeTotal(
    variables: Record<string, unknown>
): Promise<{ total: number; capped: boolean }> {
    const now = Date.now();
    if (now < upstreamRateLimitReset) {
        return { total: 0, capped: false };
    }

    try {
        const response = await fetch(ANILIST_API, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "User-Agent": "AnimeVerse/1.0",
            },
            body: JSON.stringify({ query: countQuery, variables }),
            next: { revalidate: 3600 },
        });

        if (response.status === 429) {
            const retryAfterHeader = response.headers.get("retry-after");
            const parsed = retryAfterHeader ? parseInt(retryAfterHeader, 10) : 60;
            upstreamRateLimitReset = Date.now() + (parsed || 60) * 1000;
            return { total: 0, capped: false };
        }

        const json = await response.json().catch(() => null);

        if (!response.ok || !json || json.errors || !json.data) {
            return { total: 0, capped: false };
        }

        let total = 0;
        let capped = true;

        for (let page = 1; page <= COUNT_PROBE_PAGES; page++) {
            const pageLength: number =
                json.data[`p${page}`]?.media?.length ?? 0;

            total += pageLength;

            if (pageLength < COUNT_PROBE_PER_PAGE) {
                capped = false;
                break;
            }
        }

        return { total, capped };
    } catch {
        return { total: 0, capped: false };
    }
}

async function executeAniListBrowse(
    variables: Record<string, unknown>
): Promise<BrowseResultPayload> {
    const now = Date.now();
    if (now < upstreamRateLimitReset) {
        const retryAfter = Math.max(
            1,
            Math.ceil((upstreamRateLimitReset - now) / 1000)
        );
        return {
            status: 429,
            retryAfter,
            data: {
                error: "Too Many Requests",
                message:
                    "AniList metadata rate limit active. Please retry shortly.",
                retryAfter,
            },
        };
    }

    try {
        const response = await fetch(ANILIST_API, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "User-Agent": "AnimeVerse/1.0",
                Accept: "application/json",
            },
            body: JSON.stringify({
                query,
                variables,
            }),
            next: {
                revalidate: 300,
            },
        });

        const result = await response.json().catch(() => null);

        const isRateLimited =
            response.status === 429 ||
            Boolean(
                result?.errors?.some(
                    (err: { status?: number; message?: string }) =>
                        err.status === 429 ||
                        (typeof err.message === "string" &&
                            err.message
                                .toLowerCase()
                                .includes("too many requests"))
                )
            );

        if (isRateLimited) {
            const retryAfterHeader = response.headers.get("retry-after");
            const resetHeader = response.headers.get("x-ratelimit-reset");
            let retryAfter = 60;

            if (retryAfterHeader) {
                const parsed = parseInt(retryAfterHeader, 10);
                if (!isNaN(parsed) && parsed > 0) retryAfter = parsed;
            } else if (resetHeader) {
                const resetTime = parseInt(resetHeader, 10) * 1000;
                if (!isNaN(resetTime) && resetTime > Date.now()) {
                    retryAfter = Math.ceil((resetTime - Date.now()) / 1000);
                }
            }

            upstreamRateLimitReset = Date.now() + retryAfter * 1000;

            return {
                status: 429,
                retryAfter,
                data: {
                    error: "Too Many Requests",
                    message:
                        "AniList metadata rate limit reached. Please wait before retrying.",
                    retryAfter,
                },
            };
        }

        if (!response.ok || !result || result.errors) {
            console.error("AniList browse errors:", result?.errors);
            return {
                status: response.status >= 400 ? response.status : 500,
                data: {
                    error:
                        result?.errors?.[0]?.message ||
                        "AniList browse request failed",
                },
            };
        }

        const pageData = result.data?.Page;
        if (!pageData) {
            return {
                status: 500,
                data: { error: "No browse data returned" },
            };
        }

        const anime = (pageData.media as AniListAnime[]).map(mapAniListAnime);

        return {
            status: 200,
            data: {
                anime,
                pagination: {
                    currentPage: pageData.pageInfo.currentPage,
                    lastPage: pageData.pageInfo.lastPage,
                    hasNextPage: pageData.pageInfo.hasNextPage,
                    total: pageData.pageInfo.total,
                },
            },
        };
    } catch (error) {
        console.error("AniList browse fetch error:", error);
        return {
            status: 500,
            data: {
                error:
                    error instanceof Error
                        ? error.message
                        : "Failed to fetch anime",
            },
        };
    }
}

const query = `
    query (
        $page: Int
        $perPage: Int
        $search: String
        $genre: [String]
        $format: [MediaFormat]
        $status: MediaStatus
        $statusIn: [MediaStatus]
        $season: MediaSeason
        $seasonYear: Int
        $isAdult: Boolean
        $sort: [MediaSort] = [POPULARITY_DESC]
    ) {
        Page(
            page: $page
            perPage: $perPage
        ) {
            pageInfo {
                currentPage
                lastPage
                hasNextPage
                total
            }

            media(
                type: ANIME
                search: $search
                genre_in: $genre
                format_in: $format
                status: $status
                status_in: $statusIn
                season: $season
                seasonYear: $seasonYear
                isAdult: $isAdult
                sort: $sort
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

                nextAiringEpisode {
                    episode
                    airingAt
                    timeUntilAiring
                }
            }
        }
    }
`;

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);

        const page = Math.max(
            1,
            Number(searchParams.get("page") || "1")
        );

        const perPage = Math.min(
            50,
            Math.max(
                1,
                Number(searchParams.get("perPage") || "24")
            )
        );

        const search = searchParams.get("search")?.trim();

        // The genre page asks for an accurate total separately (countOnly=1)
        // so the heavier probe never blocks the results request.
        const countOnly = searchParams.get("countOnly") === "1";

        // Accept one or many `genre` params (?genre=Action&genre=Comedy).
        const genres = searchParams
            .getAll("genre")
            .map((value) => value.trim())
            .filter(Boolean);

        // Dedicated 18+ filter (`?adult=true`) — the ONLY way to reach
        // AniList's `isAdult: true` media. Deliberately explicit rather than
        // omitted-by-default: AniList's own API does not exclude adult
        // media on its own when this argument is left out, so every other
        // Browse/genre request must pass `isAdult: false` itself to keep
        // the normal catalog adult-free.
        const isAdult = searchParams.get("adult") === "true";

        const format = searchParams.get("format")?.trim();
        const season = searchParams.get("season")?.trim();

        // A recognised collection (the full-catalogue version of a home-page
        // category — see app/data/collections.ts) is the authoritative
        // source for status/statusIn/sort: it represents "the whole Top
        // Airing category," not a filter layered on top of whatever raw
        // status/sort params the request also happens to carry, so it wins
        // over them when present. An unrecognised/missing collection falls
        // straight through to the existing raw status/sort handling —
        // `/browse?status=RELEASING` keeps working exactly as before.
        const collection = getAnimeCollection(
            searchParams.get("collection")?.trim()
        );

        const status = collection
            ? collection.status
            : searchParams.get("status")?.trim() || undefined;

        const statusIn = collection?.statusIn;

        const sortValue = searchParams.get("sort")?.trim();
        const sort = collection
            ? collection.sort
            : sortValue && ALLOWED_SORTS.has(sortValue)
                ? sortValue
                : undefined;

        const seasonYearValue =
            searchParams.get("seasonYear");

        const seasonYear = seasonYearValue
            ? Number(seasonYearValue)
            : undefined;

        if (
            seasonYear !== undefined &&
            (!Number.isInteger(seasonYear) ||
                seasonYear < 1900 ||
                seasonYear > 2100)
        ) {
            return NextResponse.json(
                { error: "Invalid season year" },
                { status: 400 }
            );
        }

        const variables: Record<string, unknown> = {
            page,
            perPage,
            // Always explicit (never conditionally omitted like the filters
            // below) — this is the catalog's actual adult-content gate, not
            // just an optional filter, so it must never silently fall back
            // to AniList's own (adult-inclusive) default.
            isAdult,
        };

        if (search) {
            variables.search = search;
        }

        if (genres.length) {
            variables.genre = genres;
        }

        if (format) {
            variables.format = [format];
        }

        if (status) {
            variables.status = status;
        }

        if (statusIn) {
            variables.statusIn = statusIn;
        }

        if (season) {
            variables.season = season;
        }

        if (seasonYear !== undefined) {
            variables.seasonYear = seasonYear;
        }

        if (sort) {
            variables.sort = [sort];
        }

        // Accurate-total request: skip the results query entirely.
        if (countOnly) {
            if (Date.now() < upstreamRateLimitReset) {
                const retryAfter = Math.max(
                    1,
                    Math.ceil((upstreamRateLimitReset - Date.now()) / 1000)
                );
                return NextResponse.json(
                    {
                        error: "Too Many Requests",
                        message:
                            "AniList metadata rate limit active. Please retry shortly.",
                        retryAfter,
                    },
                    {
                        status: 429,
                        headers: {
                            "Retry-After": String(retryAfter),
                            "Cache-Control": "no-store",
                        },
                    }
                );
            }

            const { total, capped } = await probeTotal(variables);

            return NextResponse.json({
                pagination: {
                    total,
                    totalIsCapped: capped,
                },
            });
        }

        const cacheKey = JSON.stringify(variables);
        let inFlight = inFlightBrowseRequests.get(cacheKey);
        if (!inFlight) {
            inFlight = executeAniListBrowse(variables);
            inFlightBrowseRequests.set(cacheKey, inFlight);
            inFlight.finally(() => {
                inFlightBrowseRequests.delete(cacheKey);
            });
        }

        const { status: httpStatus, data, retryAfter } = await inFlight;

        const headers: Record<string, string> = {};
        if (httpStatus === 429 && retryAfter) {
            headers["Retry-After"] = String(retryAfter);
            headers["Cache-Control"] = "no-store";
        }

        return NextResponse.json(data, {
            status: httpStatus,
            headers,
        });
    } catch (error) {
        console.error(
            "AniList browse API error:",
            error
        );

        return NextResponse.json(
            {
                error:
                    error instanceof Error
                        ? error.message
                        : "Failed to fetch anime",
            },
            { status: 500 }
        );
    }
}