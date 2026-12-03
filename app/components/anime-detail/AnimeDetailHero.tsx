"use client";

import { createScope, createTimeline, stagger, utils } from "animejs";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    Bookmark,
    Check,
    ChevronDown,
    Heart,
    Play,
    Star,
    Trash2,
} from "lucide-react";
import { formatScore, type Anime } from "../../data/anime";
import { isValidLogoUrl } from "../../lib/logoValidation";
import { LIBRARY_STATUSES, type LibraryStatus } from "../../lib/saved";
import { STATUS_LABELS as LIBRARY_STATUS_LABELS } from "../../lib/library";
import AnimeTrailerShowcase from "./AnimeTrailerShowcase";

/** AniList `Media.status` (MediaStatus) -> editorial status display label. */
const STATUS_LABELS: Record<string, string> = {
    FINISHED: "FINISHED",
    RELEASING: "AIRING",
    NOT_YET_RELEASED: "UPCOMING",
    HIATUS: "ON HIATUS",
    CANCELLED: "CANCELLED",
};

const CONFIGURED_IMAGE_HOSTS = new Set([
    "s4.anilist.co",
    "image.tmdb.org",
    "artworks.thetvdb.com",
    "thetvdb.com",
    "cdn.myanimelist.net",
]);

function isNextImageAllowedHost(src: string): boolean {
    if (src.startsWith("/")) return true;
    try {
        const { hostname } = new URL(src);
        return (
            CONFIGURED_IMAGE_HOSTS.has(hostname) ||
            hostname.endsWith(".crunchyroll.com")
        );
    } catch {
        return false;
    }
}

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
    const [failedLogoSrc, setFailedLogoSrc] = useState<string | null>(null);
    const [failedBannerSrc, setFailedBannerSrc] = useState<string | null>(null);
    const [failedPosterBackdropSrc, setFailedPosterBackdropSrc] = useState<string | null>(null);

    const heroRef = useRef<HTMLElement>(null);
    const scopeRef = useRef<ReturnType<typeof createScope> | null>(null);
    const statusMenuRef = useRef<HTMLDivElement>(null);
    const isMovie = anime.type?.toUpperCase() === "MOVIE";

    const clearHeroEntranceStyles = useCallback(() => {
        const root = heroRef.current;
        if (!root) return;
        root.querySelectorAll<HTMLElement>(
            ".anime-detail-backdrop-media, .anime-detail-poster, .anime-detail-meta-group, .anime-detail-hero-titles, .anime-detail-genres, .anime-detail-actions-group"
        ).forEach((el) => {
            el.style.opacity = "";
            el.style.transform = "";
        });
    }, []);

    // Coordinated, restrained editorial entrance on anime detail mount / ID change.
    useEffect(() => {
        const root = heroRef.current;
        if (!root) return;

        const scope = createScope({
            root: heroRef,
            mediaQueries: {
                reduceMotion: "(prefers-reduced-motion: reduce)",
            },
        }).add((self) => {
            if (self?.matches.reduceMotion) {
                clearHeroEntranceStyles();
                return;
            }

            utils.set(".anime-detail-backdrop-media", { opacity: 0, scale: 1.04 });
            utils.set(".anime-detail-poster", { opacity: 0, y: 14 });
            utils.set(
                ".anime-detail-meta-group, .anime-detail-hero-titles, .anime-detail-genres",
                { opacity: 0, y: 10 }
            );
            utils.set(".anime-detail-actions-group", { opacity: 0, y: 10 });

            createTimeline({
                defaults: { ease: "out(3)" },
                onComplete: () => {
                    clearHeroEntranceStyles();
                },
            })
                .add(
                    ".anime-detail-backdrop-media",
                    {
                        opacity: [0, 1],
                        scale: [1.04, 1],
                        duration: 680,
                    },
                    0
                )
                .add(
                    ".anime-detail-poster",
                    {
                        opacity: [0, 1],
                        y: [14, 0],
                        duration: 500,
                    },
                    60
                )
                .add(
                    ".anime-detail-meta-group, .anime-detail-hero-titles, .anime-detail-genres",
                    {
                        opacity: [0, 1],
                        y: [10, 0],
                        duration: 440,
                        delay: stagger(65),
                    },
                    130
                )
                .add(
                    ".anime-detail-actions-group",
                    {
                        opacity: [0, 1],
                        y: [10, 0],
                        duration: 400,
                    },
                    270
                );
        });

        scopeRef.current = scope;

        return () => {
            scope.revert();
            if (scopeRef.current === scope) {
                scopeRef.current = null;
            }
            clearHeroEntranceStyles();
        };
    }, [anime.id, clearHeroEntranceStyles]);

    // If My List dropdown opens while entrance animation is running, release inline transforms immediately
    // so no temporary stacking context clips the menu.
    useEffect(() => {
        if (!statusMenuOpen) return;

        if (scopeRef.current) {
            scopeRef.current.revert();
            scopeRef.current = null;
            clearHeroEntranceStyles();
        }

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
    }, [statusMenuOpen, clearHeroEntranceStyles]);

    const watchButtonLabel = continueEpisode
        ? `Continue Episode ${continueEpisode}`
        : isMovie
          ? "Watch Film"
          : "Watch Now";

    const hasValidBanner = Boolean(anime.banner) && failedBannerSrc !== anime.banner;
    const activeBackdropSrc = hasValidBanner
        ? anime.banner!
        : anime.poster && failedPosterBackdropSrc !== anime.poster
          ? anime.poster
          : null;
    const isPosterFallback = !hasValidBanner;

    const showOfficialLogo =
        isValidLogoUrl(anime.logo) && failedLogoSrc !== anime.logo;

    const statusLabel =
        anime.status && STATUS_LABELS[anime.status]
            ? STATUS_LABELS[anime.status]
            : null;

    const archivalSpecs: string[] = [];
    if (anime.type) archivalSpecs.push(anime.type);
    if (anime.year) archivalSpecs.push(String(anime.year));
    if (!isMovie && typeof anime.episodes === "number" && anime.episodes > 0) {
        archivalSpecs.push(`${anime.episodes} EP`);
    }
    if (!isMovie && totalSeasons !== null && totalSeasons !== undefined && totalSeasons > 1) {
        archivalSpecs.push(`${totalSeasons} Seasons`);
    }

    return (
        <section
            ref={heroRef}
            className={`anime-detail-hero${statusMenuOpen ? " is-menu-open" : ""}`}
        >
            {/* DEDICATED CINEMATIC BACKDROP LAYER */}
            <div className="anime-detail-backdrop" aria-hidden="true">
                {activeBackdropSrc && (
                    <div
                        className={`anime-detail-backdrop-media${
                            isPosterFallback ? " is-poster-fallback" : ""
                        }`}
                    >
                        <Image
                            src={activeBackdropSrc}
                            alt=""
                            fill
                            priority
                            sizes="(max-width: 767px) 750px, (max-width: 1279px) 1080px, 1920px"
                            unoptimized={
                                isPosterFallback ||
                                !isNextImageAllowedHost(activeBackdropSrc)
                            }
                            className="anime-detail-backdrop-img"
                            onError={() => {
                                if (hasValidBanner && anime.banner) {
                                    setFailedBannerSrc(anime.banner);
                                } else if (anime.poster) {
                                    setFailedPosterBackdropSrc(anime.poster);
                                }
                            }}
                        />
                    </div>
                )}
                <div className="anime-detail-backdrop-scrim" />
            </div>

            <div className="anime-detail-container">
                <div className="anime-detail-hero-inner">
                    {/* POSTER CARD (Crisp editorial framing) */}
                    <div className="anime-detail-poster">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={anime.poster}
                            alt={anime.title}
                            loading="eager"
                        />
                    </div>

                    {/* IDENTITY, METADATA & ACTIONS */}
                    <div className="anime-detail-hero-content">
                        {/* STRUCTURED METADATA LEDGER */}
                        {(formattedScore || statusLabel || archivalSpecs.length > 0) && (
                            <div
                                className="anime-detail-meta-group"
                                role="list"
                                aria-label="Anime metadata"
                            >
                                {(formattedScore || statusLabel) && (
                                    <div className="anime-detail-meta-primary">
                                        {formattedScore && (
                                            <div
                                                className="anime-detail-meta-chip anime-detail-meta-score"
                                                role="listitem"
                                            >
                                                <Star
                                                    size={13}
                                                    className="anime-detail-meta-icon shrink-0"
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

                                        {statusLabel && (
                                            <div
                                                className="anime-detail-meta-chip anime-detail-meta-status"
                                                role="listitem"
                                            >
                                                <span
                                                    className="anime-detail-status-dot"
                                                    aria-hidden="true"
                                                />
                                                <span className="anime-detail-meta-value">
                                                    {statusLabel}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {archivalSpecs.length > 0 && (
                                    <div className="anime-detail-meta-specs" role="listitem">
                                        {archivalSpecs.map((spec, idx) => (
                                            <span key={spec} className="anime-detail-spec-item">
                                                {idx > 0 && (
                                                    <span
                                                        className="anime-detail-spec-sep"
                                                        aria-hidden="true"
                                                    >
                                                        ·
                                                    </span>
                                                )}
                                                <span>{spec}</span>
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* OFFICIAL LOGO OR PROMINENT MANROPE FALLBACK TITLE */}
                        <div className="anime-detail-hero-titles">
                            {showOfficialLogo ? (
                                <>
                                    <h1 className="sr-only">{anime.title}</h1>
                                    <div className="anime-detail-logo-wrap">
                                        <Image
                                            src={anime.logo!}
                                            alt={anime.title}
                                            width={440}
                                            height={132}
                                            priority
                                            unoptimized={
                                                !isNextImageAllowedHost(anime.logo!) ||
                                                anime.logo!.endsWith(".svg")
                                            }
                                            className="anime-detail-hero-logo"
                                            onError={() => {
                                                if (anime.logo) {
                                                    setFailedLogoSrc(anime.logo);
                                                }
                                            }}
                                        />
                                    </div>
                                    <p className="anime-detail-hero-jp">
                                        <span>{anime.title}</span>
                                        {anime.nativeTitle && anime.nativeTitle !== anime.title && (
                                            <span> · {anime.nativeTitle}</span>
                                        )}
                                    </p>
                                </>
                            ) : (
                                <>
                                    <h1 className="anime-detail-hero-title">
                                        {anime.title}
                                    </h1>

                                    {anime.nativeTitle &&
                                        anime.nativeTitle !== anime.title && (
                                            <p className="anime-detail-hero-jp">
                                                {anime.nativeTitle}
                                            </p>
                                        )}
                                </>
                            )}
                        </div>

                        {/* GENRE LINKS */}
                        {anime.genres && anime.genres.length > 0 && (
                            <div className="anime-detail-genres">
                                {anime.genres.slice(0, 5).map((genre) => (
                                    <Link
                                        key={genre}
                                        href={`/genre/${encodeURIComponent(
                                            genre
                                        )}`}
                                        className="anime-detail-genre-chip"
                                    >
                                        {genre}
                                    </Link>
                                ))}
                            </div>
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
                                            className="anime-detail-status-menu absolute left-0 top-[calc(100%+8px)] z-50 w-full min-w-[200px] overflow-hidden rounded-xl border border-[#2e2720] bg-[#171411] p-1.5 shadow-2xl animate-in fade-in zoom-in-95 duration-150"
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

                    {/* OPTIONAL MEDIA COMPANION (TRAILER) */}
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
