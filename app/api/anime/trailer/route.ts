import { NextResponse } from "next/server";

import { getTmdbTrailers } from "../../../lib/tmdb";
import { resolveLegitimateTrailer } from "../../../lib/trailers";

/**
 * Trailer lookup for AnimeVerse:
 * 1. Resolves legitimate, non-YouTube trailers (`trailer`) for the Anime Detail page.
 * 2. Preserves legacy `trailerId` exclusively for AnimeCardHoverPreview compatibility.
 */
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const title = searchParams.get("title")?.trim();
        const yearParam = searchParams.get("year");
        const year = yearParam ? Number(yearParam) : null;
        const isMovie = searchParams.get("isMovie") === "true";
        const anilistTrailer = searchParams.get("anilistTrailer")?.trim() || null;
        const animeId = searchParams.get("id")?.trim() || null;

        if (!title) {
            return NextResponse.json(
                { error: "Missing title" },
                { status: 400 }
            );
        }

        // 1. Resolve legitimate non-YouTube trailer for detail page
        const legitimateTrailer = await resolveLegitimateTrailer(
            title,
            Number.isInteger(year) ? year : null,
            isMovie,
            animeId
        );

        // 2. Resolve legacy trailer ID (only for AnimeCardHoverPreview compatibility)
        let legacyTrailerId: string | null = null;
        try {
            const tmdbTrailers = await getTmdbTrailers(
                title,
                Number.isInteger(year) ? year : null,
                isMovie,
                anilistTrailer
            );
            legacyTrailerId = tmdbTrailers[0]?.key ?? null;
        } catch {
            legacyTrailerId = null;
        }

        return NextResponse.json({
            trailer: legitimateTrailer,
            trailerId: legacyTrailerId,
            trailers: legitimateTrailer ? [legitimateTrailer] : [],
        });
    } catch (error) {
        console.error("Trailer lookup failed:", error);
        return NextResponse.json(
            {
                trailer: null,
                trailerId: null,
                trailers: [],
                error:
                    error instanceof Error
                        ? error.message
                        : "Failed to resolve trailer",
            },
            { status: 500 }
        );
    }
}
