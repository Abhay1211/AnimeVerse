import { NextResponse } from "next/server";

import { getTmdbTrailerId } from "../../../lib/tmdb";

/**
 * Fallback trailer lookup for the AnimeCard hover preview — used ONLY when
 * AniList's own `Media.trailer` is missing (upcoming/NOT_YET_RELEASED titles
 * in particular). Called lazily, once, when a card's preview actually opens
 * — never prefetched for a whole grid.
 */
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const title = searchParams.get("title")?.trim();
        const yearParam = searchParams.get("year");
        const year = yearParam ? Number(yearParam) : null;

        if (!title) {
            return NextResponse.json(
                { error: "Missing title" },
                { status: 400 }
            );
        }

        const trailerId = await getTmdbTrailerId(
            title,
            Number.isInteger(year) ? year : null
        );

        return NextResponse.json({ trailerId });
    } catch (error) {
        console.error("Trailer fallback lookup failed:", error);
        return NextResponse.json(
            {
                trailerId: null,
                error:
                    error instanceof Error
                        ? error.message
                        : "Failed to resolve trailer",
            },
            { status: 500 }
        );
    }
}
