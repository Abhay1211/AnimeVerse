"use client";

import Link from "next/link";

function Chevron({
    direction,
}: {
    direction: "left" | "right";
}) {
    return (
        <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {direction === "left" ? (
                <path d="m15 18-6-6 6-6" />
            ) : (
                <path d="m9 18 6-6-6-6" />
            )}
        </svg>
    );
}

const crumbButton =
    "flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-white/12 bg-white/[0.03] text-white/55 transition hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-25 disabled:hover:border-white/12 disabled:hover:text-white/55";

export type WatchBreadcrumbsProps = {
    animeId: string;
    animeTitle?: string;
    episode: number;
    seasonNumber: number;
    isMovie: boolean;
    hasPrev: boolean;
    hasNext: boolean;
    onPrevEpisode: () => void;
    onNextEpisode: () => void;
};

export default function WatchBreadcrumbs({
    animeId,
    animeTitle,
    episode,
    seasonNumber,
    isMovie,
    hasPrev,
    hasNext,
    onPrevEpisode,
    onNextEpisode,
}: WatchBreadcrumbsProps) {
    return (
        <div className="flex items-center gap-2 pb-2 pt-3 text-sm">
            <button
                type="button"
                onClick={onPrevEpisode}
                disabled={!hasPrev}
                aria-label="Previous episode"
                className={crumbButton}
            >
                <Chevron direction="left" />
            </button>

            <Link
                href={`/anime/${animeId}`}
                className="min-w-0 max-w-[52vw] truncate font-mono text-[13px] text-white/60 transition hover:text-white sm:max-w-none"
            >
                {animeTitle ?? "Loading…"}
            </Link>

            <span className="font-mono text-[13px] text-white/25">
                /
            </span>

            <span className="whitespace-nowrap font-mono text-[13px] font-bold text-white">
                {isMovie
                    ? "Movie"
                    : seasonNumber > 0
                      ? `S${seasonNumber} E${episode}`
                      : `Episode ${episode}`}
            </span>

            <button
                type="button"
                onClick={onNextEpisode}
                disabled={!hasNext}
                aria-label="Next episode"
                className={crumbButton}
            >
                <Chevron direction="right" />
            </button>
        </div>
    );
}
