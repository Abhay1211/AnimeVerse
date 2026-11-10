"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
    Bookmark,
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Heart,
    Loader2,
    Radio,
    Star,
    Trash2,
} from "lucide-react";
import { formatScore, type Anime } from "../../data/anime";
import { LIBRARY_STATUSES, type LibraryStatus } from "../../lib/saved";
import { STATUS_LABELS as LIBRARY_STATUS_LABELS } from "../../lib/library";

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
    savedStatus?: LibraryStatus | null;
    savedLoading: boolean;
    savedPending: boolean;
    favorite: boolean;
    favoriteLoading: boolean;
    favoritePending: boolean;
    onToggleSaved: () => void;
    onSelectStatus?: (status: LibraryStatus) => void;
    onRemoveSaved?: () => void;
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
    savedStatus,
    savedLoading,
    savedPending,
    favorite,
    favoriteLoading,
    favoritePending,
    onToggleSaved,
    onSelectStatus,
    onRemoveSaved,
    onToggleFavorite,
    isAniListConnected,
}: WatchEpisodeHeaderProps) {
    const formattedScore = anime ? formatScore(anime.score) : null;
    const [statusMenuOpen, setStatusMenuOpen] = useState(false);
    const statusMenuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!statusMenuOpen) return;
        const handleClickOutside = (event: MouseEvent) => {
            if (
                statusMenuRef.current &&
                !statusMenuRef.current.contains(event.target as Node)
            ) {
                setStatusMenuOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [statusMenuOpen]);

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
                        className="font-medium text-cyan-300 transition-colors hover:text-cyan-200 hover:underline"
                    >
                        {anime?.title ?? "Anime details"}
                    </Link>

                    {formattedScore && (
                        <>
                            <span className="text-white/30">•</span>
                            <span className="inline-flex items-center gap-1 text-white/80">
                                <Star
                                    size={12}
                                    className="fill-[#00f2fe] text-[#00f2fe]"
                                />
                                {formattedScore}
                            </span>
                        </>
                    )}

                    {anime?.year && (
                        <>
                            <span className="text-white/30">•</span>
                            <span>{anime.year}</span>
                        </>
                    )}

                    {anime?.type && (
                        <>
                            <span className="text-white/30">•</span>
                            <span>{anime.type}</span>
                        </>
                    )}

                    {isAniListConnected && (
                        <>
                            <span className="text-white/30">•</span>
                            <span className="inline-flex items-center gap-1 text-cyan-300">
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
                    {/* My List with status dropdown */}
                    <div className="relative" ref={statusMenuRef}>
                        <button
                            type="button"
                            onClick={() => setStatusMenuOpen((prev) => !prev)}
                            disabled={savedLoading || savedPending}
                            aria-haspopup="menu"
                            aria-expanded={statusMenuOpen}
                            aria-pressed={saved}
                            className={`${actionButtonClass(saved)} w-full sm:w-auto`}
                        >
                            {savedPending || savedLoading ? (
                                <Loader2 size={14} className="animate-spin text-cyan-300" />
                            ) : (
                                <Bookmark
                                    size={14}
                                    className={saved ? "fill-cyan-300 text-cyan-300" : ""}
                                />
                            )}
                            <span className="truncate">
                                {savedLoading
                                    ? "Saving…"
                                    : saved && savedStatus
                                      ? LIBRARY_STATUS_LABELS[savedStatus]
                                      : saved
                                        ? "In My List"
                                        : "Add to List"}
                            </span>
                            <ChevronDown
                                size={12}
                                className={`transition-transform duration-200 shrink-0 opacity-70 ${
                                    statusMenuOpen ? "rotate-180" : ""
                                }`}
                                aria-hidden="true"
                            />
                        </button>

                        {statusMenuOpen && (
                            <div
                                className="absolute right-0 top-[calc(100%+6px)] z-50 w-48 overflow-hidden rounded-xl border border-cyan-400/30 bg-[#070b16]/95 p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.8)] backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150"
                                role="menu"
                            >
                                <div className="px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-white/40 border-b border-white/[0.07] mb-1">
                                    {saved ? "Update Status" : "Add to List"}
                                </div>
                                {LIBRARY_STATUSES.map((status) => {
                                    const isCurrent = saved && savedStatus === status;
                                    return (
                                        <button
                                            key={status}
                                            type="button"
                                            role="menuitem"
                                            onClick={() => {
                                                setStatusMenuOpen(false);
                                                if (onSelectStatus) {
                                                    onSelectStatus(status);
                                                } else {
                                                    onToggleSaved();
                                                }
                                            }}
                                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 font-mono text-xs font-medium transition cursor-pointer ${
                                                isCurrent
                                                    ? "bg-cyan-500/20 text-cyan-300 font-semibold border border-cyan-400/30"
                                                    : "text-white/80 hover:bg-white/[0.08] hover:text-white"
                                            }`}
                                        >
                                            <span>{LIBRARY_STATUS_LABELS[status]}</span>
                                            {isCurrent && (
                                                <Check size={13} className="text-cyan-400" />
                                            )}
                                        </button>
                                    );
                                })}

                                {saved && onRemoveSaved && (
                                    <div className="mt-1 border-t border-white/[0.07] pt-1">
                                        <button
                                            type="button"
                                            role="menuitem"
                                            onClick={() => {
                                                setStatusMenuOpen(false);
                                                onRemoveSaved();
                                            }}
                                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 font-mono text-xs font-medium text-rose-400/90 transition hover:bg-rose-950/40 hover:text-rose-300 cursor-pointer"
                                        >
                                            <Trash2 size={12} />
                                            <span>Remove from List</span>
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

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
