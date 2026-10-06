import { NextRequest, NextResponse } from "next/server";

import type { ReleaseType, ScheduleItem } from "../../../lib/schedule";

const ANILIST_API = "https://graphql.anilist.co";
const MAX_RANGE_SECONDS = 14 * 24 * 60 * 60;

type AniListSchedule = {
    episode: number | null;
    airingAt: number;
    media: {
        id: number;
        isAdult?: boolean | null;
        title: {
            english: string | null;
            romaji: string | null;
            native: string | null;
        };
        format: string | null;
        coverImage: {
            extraLarge: string | null;
            large: string | null;
        };
    } | null;
};

const query = `
    query ($start: Int!, $end: Int!, $page: Int!) {
        Page(page: $page, perPage: 100) {
            pageInfo {
                hasNextPage
            }
            airingSchedules(
                airingAt_greater: $start
                airingAt_lesser: $end
                sort: TIME
            ) {
                episode
                airingAt
                media {
                    id
                    isAdult
                    title {
                        english
                        romaji
                        native
                    }
                    format
                    coverImage {
                        extraLarge
                        large
                    }
                }
            }
        }
    }
`;

function releaseType(format: string | null): ReleaseType {
    switch (format) {
        case "MOVIE":
            return "MOVIE";
        case "OVA":
        case "SPECIAL":
            return "OVA";
        case "ONA":
        case "TV":
        case "TV_SHORT":
        default:
            return "TV";
    }
}

function readTimestamp(value: string | null): number | null {
    if (!value || !/^\d+$/.test(value)) return null;
    const timestamp = Number(value);
    return Number.isSafeInteger(timestamp) ? timestamp : null;
}

const MAX_PAGES = 4;

export async function GET(request: NextRequest) {
    const start = readTimestamp(request.nextUrl.searchParams.get("start"));
    const end = readTimestamp(request.nextUrl.searchParams.get("end"));

    if (!start || !end || end <= start || end - start > MAX_RANGE_SECONDS) {
        return NextResponse.json(
            { error: "A valid schedule range is required." },
            { status: 400 }
        );
    }

    try {
        const allSchedules: AniListSchedule[] = [];
        let page = 1;
        let hasNextPage = true;

        // AniList airingAt_greater is strictly greater (>), so start - 1 includes exact midnight.
        const queryStart = start - 1;

        while (hasNextPage && page <= MAX_PAGES) {
            const response = await fetch(ANILIST_API, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    query,
                    variables: { start: queryStart, end, page },
                }),
                next: { revalidate: 300 },
            });

            const result = await response.json();
            if (!response.ok || result.errors || !result.data) {
                throw new Error(
                    result.errors?.[0]?.message ?? "AniList schedule request failed"
                );
            }

            const pageSchedules =
                (result.data.Page.airingSchedules as AniListSchedule[]) ?? [];
            allSchedules.push(...pageSchedules);

            hasNextPage = Boolean(result.data.Page.pageInfo?.hasNextPage);
            page += 1;
        }

        const items = allSchedules
            .filter(
                (
                    schedule
                ): schedule is AniListSchedule & {
                    media: NonNullable<AniListSchedule["media"]>;
                } =>
                    schedule.media !== null && schedule.media.isAdult !== true
            )
            .map<ScheduleItem>((schedule) => ({
                id: `${schedule.media.id}-${schedule.episode ?? "release"}-${schedule.airingAt}`,
                animeId: String(schedule.media.id),
                title:
                    schedule.media.title.english ??
                    schedule.media.title.romaji ??
                    schedule.media.title.native ??
                    "Untitled anime",
                image:
                    schedule.media.coverImage.extraLarge ??
                    schedule.media.coverImage.large,
                episode: schedule.episode,
                airingAt: schedule.airingAt,
                type: releaseType(schedule.media.format),
            }));

        return NextResponse.json({ items });
    } catch (error) {
        console.error("AniList schedule API error:", error);
        return NextResponse.json(
            { error: "Unable to load release schedule." },
            { status: 502 }
        );
    }
}
