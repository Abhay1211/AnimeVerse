"use client";

import Link from "next/link";
import { ChevronRight, Home } from "lucide-react";

export type WatchBreadcrumbsProps = {
    animeId: string;
    animeTitle?: string;
    episode: number;
    seasonNumber: number;
    isMovie: boolean;
    hasPrev?: boolean;
    hasNext?: boolean;
    onPrevEpisode?: () => void;
    onNextEpisode?: () => void;
};

export default function WatchBreadcrumbs({
    animeId,
    animeTitle,
    episode,
    seasonNumber,
    isMovie,
}: WatchBreadcrumbsProps) {
    return (
        <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 py-2.5 text-xs text-[#a89f91] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
            <Link
                href="/browse"
                className="inline-flex items-center gap-1.5 text-[#a89f91] hover:text-[#f5f0e8] transition-colors duration-150 shrink-0"
            >
                <Home size={13} className="shrink-0 text-[#6e665b]" />
                <span>Home</span>
            </Link>

            <ChevronRight
                size={12}
                className="text-[#6e665b] shrink-0"
                aria-hidden="true"
            />

            <Link
                href={`/anime/${animeId}`}
                className="max-w-[110px] xs:max-w-[160px] sm:max-w-[280px] md:max-w-[420px] truncate text-[#a89f91] hover:text-[#f5f0e8] transition-colors duration-150 shrink-0 font-medium"
                title={animeTitle}
            >
                {animeTitle ?? "Loading…"}
            </Link>

            <ChevronRight
                size={12}
                className="text-[#6e665b] shrink-0"
                aria-hidden="true"
            />

            <span className="text-[#6e665b] shrink-0">Watch</span>

            <ChevronRight
                size={12}
                className="text-[#6e665b] shrink-0"
                aria-hidden="true"
            />

            <span className="font-mono text-xs font-semibold text-[#c29b68] whitespace-nowrap shrink-0">
                {isMovie
                    ? "Full Movie"
                    : seasonNumber > 1
                      ? `S${seasonNumber} · E${episode}`
                      : `Episode ${episode}`}
            </span>
        </nav>
    );
}
