"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
    Bookmark,
    CalendarDays,
    Check,
    ChevronDown,
    CircleCheck,
    Film,
    Heart,
    Layers3,
    ListVideo,
    Play,
    Star,
    Trash2,
    Tv,
} from "lucide-react";
import { formatScore, type Anime } from "../../data/anime";
import { LIBRARY_STATUSES, type LibraryStatus } from "../../lib/saved";
import { STATUS_LABELS as LIBRARY_STATUS_LABELS } from "../../lib/library";
import AnimeTrailerShowcase from "./AnimeTrailerShowcase";

/** AniList `Media.status` (MediaStatus) -> the hero pill's display label. */
const STATUS_LABELS: Record<string, string> = {
    FINISHED: "FINISHED",
    RELEASING: "AIRING",
    NOT_YET_RELEASED: "UPCOMING",
    HIATUS: "ON HIATUS",
    CANCELLED: "CANCELLED",
};

export type AnimeDetailHeroProps = {
    anime: Anime;
    totalSeasons: number | null;
    continueEpisode: number | null;
    saved: boolean;
    savedStatus?: LibraryStatus | null;
    savedLoading: boolean;
    savedPending: boolean;
    favorite: boolean;
    favoriteLoading: boolean;
    favoritePending: boolean;
    onWatch: () => void;
    onToggleSaved: () => void;
    onSelectStatus?: (status: LibraryStatus) => void;
    onRemoveSaved?: () => void;
    onToggleFavorite: () => void;
};

export default function AnimeDetailHero({
    anime,
    totalSeasons,
    continueEpisode,
    saved,
    savedStatus,
    savedLoading,
    savedPending,
    favorite,
    favoriteLoading,
    favoritePending,
    onWatch,
    onToggleSaved,
    onSelectStatus,
    onRemoveSaved,
    onToggleFavorite,
}: AnimeDetailHeroProps) {
    const formattedScore = formatScore(anime.score);
    const [statusMenuOpen, setStatusMenuOpen] = useState(false);
    const statusMenuRef = useRef<HTMLDivElement>(null);
    const isMovie = anime.type?.toUpperCase() === "MOVIE";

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

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setStatusMenuOpen(false);
            }
        };

        const handleScroll = () => {
            setStatusMenuOpen(false);
        };

        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("keydown", handleKeyDown);
        window.addEventListener("scroll", handleScroll, { passive: true });

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("scroll", handleScroll);
        };
    }, [statusMenuOpen]);

    const watchButtonLabel = continueEpisode
        ? `Continue Episode ${continueEpisode}`
        : isMovie
          ? "Watch Film"
          : "Watch Now";

    return (
        <section
            className={`anime-detail-hero${statusMenuOpen ? " is-menu-open" : ""}`}
            style={{
                backgroundImage: `
                    linear-gradient(
                        to right,
                        rgba(15, 13, 11, 0.98) 0%,
                        rgba(15, 13, 11, 0.92) 40%,
                        rgba(15, 13, 11, 0.70) 75%,
                        rgba(15, 13, 11, 0.50) 100%
                    ),
                    linear-gradient(
                        to top,
                        #0f0d0b 0%,
                        rgba(15, 13, 11, 0.90) 30%,
                        transparent 75%
                    ),
                    url("${anime.banner || anime.poster}")
                `,
            }}
        >
            <div className="anime-detail-container">
                <div className="anime-detail-hero-inner">
                    {/* POSTER CARD (Editorial crisp presentation, no overlay clutter) */}
                    <div className="anime-detail-poster">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={anime.poster}
                            alt={anime.title}
                            loading="eager"
                        />
                    </div>

                    {/* CONTENT COLUMN */}
                    <div className="anime-detail-hero-content">
                        <div className="anime-detail-hero-info">
                            {/* METADATA CHIPS ROW */}
                            <div className="anime-detail-meta" role="list" aria-label="Anime metadata">
                                {formattedScore && (
                                    <div className="anime-detail-meta-chip anime-detail-meta-score" role="listitem">
                                        <Star
                                            size={14}
                                            className="anime-detail-meta-icon text-[#c29b68] shrink-0"
                                            fill="#c29b68"
                                            color="#c29b68"
                                            aria-hidden="true"
                                        />
                                        <span className="anime-detail-meta-value">
                                            <strong>{formattedScore}</strong>
                                            <small>/10</small>
                                        </span>
                                    </div>
                                )}

                                {anime.year && (
                                    <div className="anime-detail-meta-chip" role="listitem">
                                        <CalendarDays
                                            size={14}
                                            className="anime-detail-meta-icon shrink-0"
                                            aria-hidden="true"
                                        />
                                        <span className="anime-detail-meta-value">{anime.year}</span>
                                    </div>
                                )}

                                {anime.status && STATUS_LABELS[anime.status] && (
                                    <div className="anime-detail-meta-chip anime-detail-meta-status" role="listitem">
                                        <CircleCheck
                                            size={14}
                                            className="anime-detail-meta-icon text-[#c29b68] shrink-0"
                                            aria-hidden="true"
                                        />
                                        <span className="anime-detail-meta-value">
                                            {STATUS_LABELS[anime.status]}
                                        </span>
                                    </div>
                                )}

                                {anime.type && (
                                    <div className="anime-detail-meta-chip" role="listitem">
                                        {isMovie ? (
                                            <Film
                                                size={14}
                                                className="anime-detail-meta-icon shrink-0"
                                                aria-hidden="true"
                                            />
                                        ) : (
                                            <Tv
                                                size={14}
                                                className="anime-detail-meta-icon shrink-0"
                                                aria-hidden="true"
                                            />
                                        )}
                                        <span className="anime-detail-meta-value">{anime.type}</span>
                                    </div>
                                )}

                                {!isMovie && typeof anime.episodes === "number" && anime.episodes > 0 && (
                                    <div className="anime-detail-meta-chip" role="listitem">
                                        <ListVideo
                                            size={14}
                                            className="anime-detail-meta-icon shrink-0"
                                            aria-hidden="true"
                                        />
                                        <span className="anime-detail-meta-value">
                                            {anime.episodes} eps
                                        </span>
                                    </div>
                                )}

                                {!isMovie && totalSeasons !== null && totalSeasons !== undefined && totalSeasons > 1 && (
                                    <div className="anime-detail-meta-chip" role="listitem">
                                        <Layers3
                                            size={14}
                                            className="anime-detail-meta-icon shrink-0"
                                            aria-hidden="true"
                                        />
                                        <span className="anime-detail-meta-value">
                                            {totalSeasons} Seasons
                                        </span>
                                    </div>
                                )}
                            </div>

                            {/* DISPLAY TITLE (Manrope font) */}
                            <div className="anime-detail-hero-titles">
                                <h1 className="anime-detail-hero-title">
                                    {anime.title}
                                </h1>

                                {anime.nativeTitle &&
                                    anime.nativeTitle !== anime.title && (
                                        <p className="anime-detail-hero-jp">
                                            {anime.nativeTitle}
                                        </p>
                                    )}
                            </div>

                            {/* GENRE PILLS */}
                            {anime.genres && anime.genres.length > 0 && (
                                <div className="anime-detail-genres">
                                    {anime.genres.slice(0, 5).map((genre) => (
                                        <Link
                                            key={genre}
                                            href={`/search?genre=${encodeURIComponent(
                                                genre
                                            )}`}
                                            className="anime-detail-genre-chip"
                                        >
                                            {genre}
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* ACTION BUTTONS */}
                        <div className="anime-detail-actions-group">
                            <div className="anime-detail-primary-action">
                                <button
                                    type="button"
                                    className="anime-detail-watch"
                                    onClick={onWatch}
                                >
                                    <Play
                                        size={16}
                                        fill="currentColor"
                                        aria-hidden="true"
                                    />
                                    <span>{watchButtonLabel}</span>
                                </button>
                            </div>

                            <div className="anime-detail-secondary-actions">
                                {/* My List button with status selector popover */}
                                <div
                                    className={`relative flex-1${statusMenuOpen ? " z-50" : ""}`}
                                    ref={statusMenuRef}
                                >
                                    <button
                                        type="button"
                                        className={`anime-detail-secondary w-full${
                                            saved ? " is-active" : ""
                                        }`}
                                        aria-haspopup="menu"
                                        aria-expanded={statusMenuOpen}
                                        onClick={() => setStatusMenuOpen((prev) => !prev)}
                                        disabled={savedLoading || savedPending}
                                    >
                                        <Bookmark
                                            size={15}
                                            fill={saved ? "currentColor" : "none"}
                                            aria-hidden="true"
                                        />
                                        <span className="truncate">
                                            {savedPending
                                                ? "Saving…"
                                                : savedLoading
                                                  ? "Loading…"
                                                  : saved && savedStatus
                                                    ? LIBRARY_STATUS_LABELS[savedStatus]
                                                    : saved
                                                      ? "In My List"
                                                      : "Add to List"}
                                        </span>
                                        <ChevronDown
                                            size={13}
                                            className={`transition-transform duration-200 shrink-0 opacity-70 ${
                                                statusMenuOpen ? "rotate-180" : ""
                                            }`}
                                            aria-hidden="true"
                                        />
                                    </button>

                                    {statusMenuOpen && (
                                        <div
                                            className="absolute left-0 top-[calc(100%+8px)] z-50 w-full min-w-[200px] overflow-hidden rounded-xl border border-[#2e2720] bg-[#171411] p-1.5 shadow-2xl animate-in fade-in zoom-in-95 duration-150"
                                            role="menu"
                                        >
                                            <div className="px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6e665b] border-b border-[#2e2720] mb-1">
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
                                                                ? "bg-[#1e1a16] text-[#c29b68] font-semibold border border-[#2e2720]"
                                                                : "text-[#a89f91] hover:bg-[#1e1a16] hover:text-[#f5f0e8]"
                                                        }`}
                                                    >
                                                        <span>{LIBRARY_STATUS_LABELS[status]}</span>
                                                        {isCurrent && (
                                                            <Check size={13} className="text-[#c29b68]" />
                                                        )}
                                                    </button>
                                                );
                                            })}

                                            {saved && onRemoveSaved && (
                                                <div className="mt-1 border-t border-[#2e2720] pt-1">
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
                                    className={`anime-detail-secondary anime-detail-fav-btn${
                                        favorite ? " is-favorited" : ""
                                    }`}
                                    aria-label={
                                        favorite
                                            ? "Remove from favorites"
                                            : "Add to favorites"
                                    }
                                    aria-pressed={favorite}
                                    onClick={onToggleFavorite}
                                    disabled={favoriteLoading || favoritePending}
                                >
                                    <Heart
                                        size={15}
                                        fill={favorite ? "#ff4d67" : "none"}
                                        color={favorite ? "#ff4d67" : "currentColor"}
                                        aria-hidden="true"
                                    />
                                    <span>
                                        {favoritePending
                                            ? "…"
                                            : favorite
                                              ? "Favorited"
                                              : "Favorite"}
                                    </span>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* CINEMATIC TRAILER PREVIEW (FIRST VIEWPORT) */}
                    <div className="anime-detail-hero-trailer">
                        <AnimeTrailerShowcase
                            animeTitle={anime.title}
                            year={anime.year}
                            isMovie={isMovie}
                            animeId={anime.id}
                        />
                    </div>
                </div>
            </div>
        </section>
    );
}
