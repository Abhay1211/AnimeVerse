"use client";

import Link from "next/link";
import {
    Bookmark,
    ChevronLeft,
    ChevronRight,
    Heart,
    Loader2,
    Radio,
    Star,
} from "lucide-react";
import { formatScore, type Anime } from "../../data/anime";

export type WatchEpisodeHeaderProps = {
    anime: Anime | null;
    animeId: string;
    episode: number;
    episodeTitle?: string;
    seasonNumber: number;
    isMovie: boolean;
    hasPrev: boolean;
    hasNext: boolean;
    onPrevEpisode: () => void;
    onNextEpisode: () => void;
    saved: boolean;
    savedLoading: boolean;
    savedPending: boolean;
    favorite: boolean;
    favoriteLoading: boolean;
    favoritePending: boolean;
    onToggleSaved: () => void;
    onToggleFavorite: () => void;
    isAniListConnected: boolean;
};

export default function WatchEpisodeHeader({
    anime,
    animeId,
    episode,
    episodeTitle,
    seasonNumber,
    isMovie,
    hasPrev,
    hasNext,
    onPrevEpisode,
    onNextEpisode,
    saved,
    savedLoading,
    savedPending,
    favorite,
    favoriteLoading,
    favoritePending,
    onToggleSaved,
    onToggleFavorite,
    isAniListConnected,
}: WatchEpisodeHeaderProps) {
    const formattedScore = anime ? formatScore(anime.score) : null;

    const navButtonClass =
        "inline-flex min-h-[38px] h-9 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3.5 text-xs font-medium text-white/80 transition-colors duration-150 hover:border-white/20 hover:bg-white/[0.07] hover:text-white disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-white/10 disabled:hover:bg-white/[0.03] disabled:hover:text-white/80 cursor-pointer";

    const actionButtonClass = (active: boolean) =>
        `inline-flex min-h-[38px] h-9 items-center justify-center gap-1.5 rounded-lg border px-3.5 text-xs font-medium transition-colors duration-150 cursor-pointer ${
            active
                ? "border-cyan-400/60 bg-cyan-950/40 text-cyan-200"
                : "border-white/10 bg-white/[0.03] text-white/70 hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
        } disabled:cursor-not-allowed disabled:opacity-50`;

    return (
        <section
            aria-label="Episode information and actions"
            className="rounded-xl border border-white/[0.08] bg-[#070b16] p-4 sm:p-5"
        >
            {/* Top row: Episode title & Series metadata */}
            <div className="flex flex-col gap-2">
                {/* Heading */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h1 className="text-lg sm:text-xl md:text-2xl font-bold tracking-tight text-white break-words leading-snug">
                        {isMovie ? (
                            <span>{anime?.title ?? "Full Movie"}</span>
                        ) : (
                            <span>
                                {seasonNumber > 1
                                    ? `Season ${seasonNumber} · Episode ${episode}`
                                    : `Episode ${episode}`}
                                {episodeTitle && (
                                    <span className="font-normal text-white/70">
                                        {" — "}
                                        {episodeTitle}
                                    </span>
                                )}
                            </span>
                        )}
                    </h1>
                </div>

                {/* Subtitle / Series metadata bar */}
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-white/60">
                    <Link
                        href={`/anime/${animeId}`}
                        className="font-medium text-white/80 hover:text-cyan-300 transition-colors duration-150 truncate max-w-[200px] xs:max-w-[260px] sm:max-w-[400px]"
                        title={anime?.title}
                    >
                        {anime?.title ?? "Anime Details"}
                    </Link>

                    {formattedScore && (
                        <>
                            <span className="text-white/20">·</span>
                            <span className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[11px] font-medium text-amber-300">
                                <Star
                                    size={10}
                                    className="fill-amber-300 text-amber-300"
                                    aria-hidden="true"
                                />
                                {formattedScore}
                            </span>
                        </>
                    )}

                    {anime?.year && (
                        <>
                            <span className="text-white/20">·</span>
                            <span className="font-mono text-[11px] text-white/50">{anime.year}</span>
                        </>
                    )}

                    {anime?.type && (
                        <>
                            <span className="text-white/20">·</span>
                            <span className="font-mono text-[11px] uppercase text-white/50">{anime.type}</span>
                        </>
                    )}

                    {anime?.status === "RELEASING" && (
                        <>
                            <span className="text-white/20">·</span>
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-emerald-400">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                AIRING
                            </span>
                        </>
                    )}

                    {isAniListConnected && (
                        <>
                            <span className="text-white/20">·</span>
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-cyan-300/80">
                                <Radio size={11} className="text-cyan-400" />
                                AniList Sync Active
                            </span>
                        </>
                    )}
                </div>
            </div>

            {/* Bottom row: Interactive Actions Toolbar */}
            <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-t border-white/[0.07] pt-3.5">
                {/* Left: Previous / Next Episode buttons */}
                {!isMovie && (
                    <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                        <button
                            type="button"
                            onClick={onPrevEpisode}
                            disabled={!hasPrev}
                            aria-label="Previous episode"
                            className={navButtonClass}
                        >
                            <ChevronLeft size={15} />
                            <span>Prev Ep</span>
                        </button>

                        <button
                            type="button"
                            onClick={onNextEpisode}
                            disabled={!hasNext}
                            aria-label="Next episode"
                            className={navButtonClass}
                        >
                            <span>Next Ep</span>
                            <ChevronRight size={15} />
                        </button>
                    </div>
                )}

                {/* Right: Save to List and Favorite actions */}
                <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                    <button
                        type="button"
                        onClick={onToggleSaved}
                        disabled={savedLoading || savedPending}
                        aria-pressed={saved}
                        className={actionButtonClass(saved)}
                    >
                        {savedPending || savedLoading ? (
                            <Loader2 size={14} className="animate-spin text-cyan-300" />
                        ) : (
                            <Bookmark
                                size={14}
                                className={saved ? "fill-cyan-300 text-cyan-300" : ""}
                            />
                        )}
                        <span>
                            {savedLoading
                                ? "Saving…"
                                : saved
                                  ? "In My List"
                                  : "Add to List"}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={onToggleFavorite}
                        disabled={favoriteLoading || favoritePending}
                        aria-pressed={favorite}
                        className={actionButtonClass(favorite)}
                    >
                        {favoritePending || favoriteLoading ? (
                            <Loader2 size={14} className="animate-spin text-rose-400" />
                        ) : (
                            <Heart
                                size={14}
                                className={favorite ? "fill-rose-500 text-rose-500" : ""}
                            />
                        )}
                        <span>{favorite ? "Favorited" : "Favorite"}</span>
                    </button>
                </div>
            </div>
        </section>
    );
}
