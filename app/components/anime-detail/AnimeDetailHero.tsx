"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
    Bookmark,
    Calendar,
    Check,
    ChevronDown,
    Heart,
    Play,
    Star,
    Trash2,
    Tv,
} from "lucide-react";
import { formatScore, type Anime } from "../../data/anime";
import { LIBRARY_STATUSES, type LibraryStatus } from "../../lib/saved";
import { STATUS_LABELS as LIBRARY_STATUS_LABELS } from "../../lib/library";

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

    // Create a clean, plain-text synopsis excerpt for the hero (stripped of HTML tags)
    const cleanExcerpt = anime.description
        ? anime.description
              .replace(/<[^>]*>/g, " ")
              .replace(/\s+/g, " ")
              .trim()
        : "";
    const heroExcerpt =
        cleanExcerpt.length > 220
            ? `${cleanExcerpt.slice(0, 220).replace(/[,;.\s]+$/, "")}…`
            : cleanExcerpt;

    return (
        <section
            className="anime-detail-hero"
            style={{
                backgroundImage: `
                    linear-gradient(
                        to right,
                        rgba(3, 7, 18, 0.98) 0%,
                        rgba(3, 7, 18, 0.88) 35%,
                        rgba(3, 7, 18, 0.55) 70%,
                        rgba(3, 7, 18, 0.35) 100%
                    ),
                    linear-gradient(
                        to top,
                        #030712 0%,
                        rgba(3, 7, 18, 0.85) 25%,
                        transparent 70%
                    ),
                    url("${anime.banner || anime.poster}")
                `,
            }}
        >
            <div className="anime-detail-container">
                <div className="anime-detail-hero-inner">
                    {/* LEFT CONTENT COLUMN */}
                    <div className="anime-detail-hero-content">
                        {/* METADATA CHIPS ROW */}
                        <div className="anime-detail-meta">
                            {formattedScore && (
                                <span className="anime-detail-meta-score">
                                    <Star
                                        size={12}
                                        fill="#00f2fe"
                                        color="#00f2fe"
                                        aria-hidden="true"
                                    />
                                    <strong>{formattedScore}</strong>
                                    <small>/10</small>
                                </span>
                            )}

                            {anime.year && (
                                <span className="anime-detail-meta-chip">
                                    <Calendar size={12} aria-hidden="true" />
                                    <span>{anime.year}</span>
                                </span>
                            )}

                            {anime.status && STATUS_LABELS[anime.status] && (
                                <span className="anime-detail-meta-chip anime-detail-meta-status">
                                    <span
                                        className="anime-detail-pulse"
                                        aria-hidden="true"
                                    />
                                    <span>{STATUS_LABELS[anime.status]}</span>
                                </span>
                            )}

                            {anime.type && (
                                <span className="anime-detail-meta-chip">
                                    <Tv size={12} aria-hidden="true" />
                                    <span>{anime.type}</span>
                                </span>
                            )}

                            {anime.episodes && (
                                <span className="anime-detail-meta-chip">
                                    <span>{anime.episodes} eps</span>
                                </span>
                            )}

                            {totalSeasons !== null && (
                                <span className="anime-detail-meta-chip">
                                    <span>
                                        {totalSeasons}{" "}
                                        {totalSeasons === 1 ? "Season" : "Seasons"}
                                    </span>
                                </span>
                            )}
                        </div>

                        {/* TITLE */}
                        <h1 className="anime-detail-hero-title">
                            {anime.title}
                        </h1>

                        {anime.nativeTitle &&
                            anime.nativeTitle !== anime.title && (
                                <p className="anime-detail-hero-jp">
                                    {anime.nativeTitle}
                                </p>
                            )}

                        {/* GENRES */}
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

                        {/* SYNOPSIS EXCERPT */}
                        {heroExcerpt && (
                            <p className="anime-detail-hero-excerpt">
                                {heroExcerpt}
                            </p>
                        )}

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
                                    <span>
                                        {continueEpisode
                                            ? `Continue Episode ${continueEpisode}`
                                            : "Watch Now"}
                                    </span>
                                </button>
                            </div>

                            <div className="anime-detail-secondary-actions">
                                {/* My List button with status selector popover */}
                                <div className="relative flex-1" ref={statusMenuRef}>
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
                                            className="absolute left-0 top-[calc(100%+8px)] z-50 w-full min-w-[200px] overflow-hidden rounded-xl border border-cyan-400/30 bg-[#070b16]/95 p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.8)] backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150"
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

                    {/* RIGHT POSTER CARD */}
                    <div className="anime-detail-poster">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={anime.poster} alt={anime.title} />

                        <div className="anime-detail-poster-overlay">
                            <div>
                                <p>Seasons</p>
                                <strong>
                                    {totalSeasons !== null ? totalSeasons : 1}
                                </strong>
                            </div>

                            <div>
                                <p>Format</p>
                                <strong>{anime.type || "TV"}</strong>
                            </div>

                            <div>
                                <p>Status</p>
                                <strong>{anime.status || "Unknown"}</strong>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
