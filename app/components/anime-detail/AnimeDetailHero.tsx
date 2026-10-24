"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import type { Anime } from "../../data/anime";

/** AniList `Media.status` (MediaStatus) -> the hero pill's display label.
 *  Deliberately explicit (not `formatEnumLabel`) since a couple of these
 *  read nothing like their raw enum — e.g. RELEASING -> "Currently Airing",
 *  NOT_YET_RELEASED -> "Upcoming". Anything outside this exact set (a
 *  missing value, or a future AniList status this list doesn't know yet)
 *  has no entry here on purpose, so the caller can omit the pill instead of
 *  showing a raw/broken enum. */
const STATUS_LABELS: Record<string, string> = {
    FINISHED: "FINISHED",
    RELEASING: "CURRENTLY AIRING",
    NOT_YET_RELEASED: "UPCOMING",
    HIATUS: "ON HIATUS",
    CANCELLED: "CANCELLED",
};

export type AnimeDetailHeroProps = {
    anime: Anime;
    totalSeasons: number | null;
    continueEpisode: number | null;
    saved: boolean;
    savedLoading: boolean;
    savedPending: boolean;
    favorite: boolean;
    favoriteLoading: boolean;
    favoritePending: boolean;
    onWatch: () => void;
    onToggleSaved: () => void;
    onToggleFavorite: () => void;
};

export default function AnimeDetailHero({
    anime,
    totalSeasons,
    continueEpisode,
    saved,
    savedLoading,
    savedPending,
    favorite,
    favoriteLoading,
    favoritePending,
    onWatch,
    onToggleSaved,
    onToggleFavorite,
}: AnimeDetailHeroProps) {
    return (
        <section
            className="anime-detail-hero"
            style={{
                backgroundImage: `
                    linear-gradient(
                        to right,
                        rgba(0,0,0,0.95) 0%,
                        rgba(0,0,0,0.75) 45%,
                        rgba(0,0,0,0.25) 100%
                    ),
                    linear-gradient(
                        to top,
                        #000 0%,
                        transparent 60%
                    ),
                    url("${anime.banner || anime.poster}")
                `,
            }}
        >
            <div className="anime-detail-container">
                <div className="anime-detail-hero-inner">
                    {/* LEFT CONTENT */}
                    <div className="anime-detail-hero-content">
                        <div className="anime-detail-meta">
                            {anime.year && (
                                <span>
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        width="12"
                                        height="12"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    >
                                        <path d="M8 2v4" />
                                        <path d="M16 2v4" />
                                        <rect
                                            width="18"
                                            height="18"
                                            x="3"
                                            y="4"
                                            rx="2"
                                        />
                                        <path d="M3 10h18" />
                                    </svg>

                                    {anime.year}
                                </span>
                            )}

                            <span>
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="12"
                                    height="12"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <rect
                                        width="20"
                                        height="15"
                                        x="2"
                                        y="7"
                                        rx="2"
                                    />
                                    <polyline points="17 2 12 7 7 2" />
                                </svg>

                                {anime.type}
                            </span>

                            {anime.status && STATUS_LABELS[anime.status] && (
                                <span>
                                    <i
                                        className="anime-detail-status-dot"
                                        aria-hidden="true"
                                    />
                                    {STATUS_LABELS[anime.status]}
                                </span>
                            )}
                        </div>

                        <h1>{anime.title}</h1>

                        {anime.nativeTitle && (
                            <p className="anime-detail-native-title">
                                {anime.nativeTitle}
                            </p>
                        )}

                        <div className="anime-detail-genres">
                            {anime.genres.map((genre) => (
                                <Link
                                    key={genre}
                                    href={`/genre/${encodeURIComponent(genre)}`}
                                >
                                    {genre}
                                </Link>
                            ))}
                        </div>

                        <div className="anime-detail-actions">
                            <button
                                type="button"
                                className="anime-detail-watch"
                                onClick={onWatch}
                            >
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="14"
                                    height="14"
                                    viewBox="0 0 24 24"
                                    fill="currentColor"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <polygon points="6 3 20 12 6 21 6 3" />
                                </svg>

                                {continueEpisode
                                    ? `Continue Episode ${continueEpisode}`
                                    : "Watch Now"}
                            </button>

                            <button
                                type="button"
                                className={`anime-detail-secondary${
                                    saved ? " is-active" : ""
                                }`}
                                aria-pressed={saved}
                                onClick={onToggleSaved}
                                disabled={savedLoading || savedPending}
                            >
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="14"
                                    height="14"
                                    viewBox="0 0 24 24"
                                    fill={saved ? "currentColor" : "none"}
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
                                </svg>

                                {savedPending
                                    ? "Saving…"
                                    : savedLoading
                                      ? "Loading…"
                                      : saved
                                        ? "Unsave"
                                        : "Save"}
                            </button>

                            <button
                                type="button"
                                className="anime-detail-secondary"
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
                                    size={16}
                                    fill={favorite ? "#ff4d67" : "none"}
                                    color={favorite ? "#ff4d67" : "currentColor"}
                                    aria-hidden="true"
                                />
                                Favorite
                            </button>
                        </div>
                    </div>

                    {/* RIGHT POSTER */}
                    <div className="anime-detail-poster">
                        <img src={anime.poster} alt={anime.title} />

                        <div className="anime-detail-poster-overlay">
                            <div>
                                <p>Seasons</p>
                                <strong>
                                    {anime.type?.toUpperCase() === "MOVIE"
                                        ? "—"
                                        : totalSeasons ?? "—"}
                                </strong>
                            </div>

                            <div>
                                <p>Episodes</p>
                                <strong>
                                    {anime.type?.toUpperCase() === "MOVIE"
                                        ? "—"
                                        : anime.episodes ?? "Unknown"}
                                </strong>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
