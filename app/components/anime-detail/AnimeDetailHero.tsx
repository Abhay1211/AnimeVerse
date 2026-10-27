"use client";

import Link from "next/link";
import { Bookmark, Heart, Play, Star, Calendar, Tv } from "lucide-react";
import { formatScore, type Anime } from "../../data/anime";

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
    const formattedScore = formatScore(anime.score);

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
                                <span>
                                    <Calendar size={12} aria-hidden="true" />
                                    {anime.year}
                                </span>
                            )}

                            {anime.type && (
                                <span>
                                    <Tv size={12} aria-hidden="true" />
                                    {anime.type}
                                </span>
                            )}

                            {anime.status && STATUS_LABELS[anime.status] && (
                                <span className="anime-detail-meta-status">
                                    <i
                                        className="anime-detail-status-dot"
                                        aria-hidden="true"
                                    />
                                    {STATUS_LABELS[anime.status]}
                                </span>
                            )}

                            {anime.isAdult && (
                                <span className="anime-detail-meta-rating">
                                    18+
                                </span>
                            )}
                        </div>

                        {/* TITLE & NATIVE TITLE */}
                        <div className="anime-detail-hero-titles">
                            <h1 className="anime-detail-title">{anime.title}</h1>

                            {anime.nativeTitle && (
                                <p className="anime-detail-native-title">
                                    {anime.nativeTitle}
                                </p>
                            )}
                        </div>

                        {/* GENRES ROW */}
                        {anime.genres.length > 0 && (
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
                        )}

                        {/* SYNOPSIS EXCERPT */}
                        {heroExcerpt && (
                            <p className="anime-detail-hero-excerpt">
                                {heroExcerpt}
                            </p>
                        )}

                        {/* ACTION BUTTONS (SEPARATED PRIMARY & SECONDARY) */}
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
                                <button
                                    type="button"
                                    className={`anime-detail-secondary${
                                        saved ? " is-active" : ""
                                    }`}
                                    aria-pressed={saved}
                                    onClick={onToggleSaved}
                                    disabled={savedLoading || savedPending}
                                >
                                    <Bookmark
                                        size={15}
                                        fill={saved ? "currentColor" : "none"}
                                        aria-hidden="true"
                                    />
                                    <span>
                                        {savedPending
                                            ? "Saving…"
                                            : savedLoading
                                              ? "Loading…"
                                              : saved
                                                ? "In My List"
                                                : "Add to List"}
                                    </span>
                                </button>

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

