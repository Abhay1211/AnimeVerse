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
            className="flex items-center gap-2 py-2.5 text-xs text-white/50 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
            <Link
                href="/browse"
                className="inline-flex items-center gap-1.5 text-white/60 hover:text-white transition-colors duration-150 shrink-0"
            >
                <Home size={13} className="shrink-0 text-white/45" />
                <span>Home</span>
            </Link>

            <ChevronRight
                size={12}
                className="text-white/20 shrink-0"
                aria-hidden="true"
            />

            <Link
                href={`/anime/${animeId}`}
                className="max-w-[110px] xs:max-w-[160px] sm:max-w-[280px] md:max-w-[420px] truncate text-white/60 hover:text-white transition-colors duration-150 shrink-0 font-medium"
                title={animeTitle}
            >
                {animeTitle ?? "Loading…"}
            </Link>

            <ChevronRight
                size={12}
                className="text-white/20 shrink-0"
                aria-hidden="true"
            />

            <span className="text-white/40 shrink-0">Watch</span>

            <ChevronRight
                size={12}
                className="text-white/20 shrink-0"
                aria-hidden="true"
            />

            <span className="font-mono text-xs font-semibold text-cyan-300 whitespace-nowrap shrink-0">
                {isMovie
                    ? "Full Movie"
                    : seasonNumber > 1
                      ? `S${seasonNumber} · E${episode}`
                      : `Episode ${episode}`}
            </span>
        </nav>
    );
}
