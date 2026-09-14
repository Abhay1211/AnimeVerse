"use client";

import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { formatScore } from "../data/anime";
import { loadYouTubeIframeApi, type YouTubePlayer } from "../lib/youtubeIframeApi";

export type AnimeCardPreviewData = {
    id: string;
    title: string;
    image: string;
    banner?: string | null;
    score?: number;
    episodes?: number;
    format?: string;
    year?: number | null;
    status?: string | null;
    studios?: string[];
    genres?: string[];
    description?: string;
    /** AniList trailer id, when AniList itself has one. */
    trailerId?: string | null;
    /** MyAnimeList id, when known — drives the Jikan trailer lookup below. */
    idMal?: number | null;
};

type AnimeCardHoverPreviewProps = {
    anime: AnimeCardPreviewData;
    /**
     * The card element that triggered this preview. Re-measured (via
     * `getBoundingClientRect()`) on every reposition rather than captured
     * once — a snapshot rect would go stale the moment the page scrolls,
     * leaving the preview visually detached from the card it belongs to.
     */
    anchorElement: HTMLElement;
    reducedMotion: boolean;
};

const MARGIN = 12;
/** Used only for the very first paint, before the panel has ever rendered
 *  and its real height is known — corrected immediately by the layout
 *  effect below once it has. */
const HEIGHT_ESTIMATE = 335;

/**
 * Trailer source priority: Jikan (MAL) -> AniList -> TMDB. Caches the final
 * resolved result per anime id so repeat hovers in the same session never
 * re-resolve (never re-hit Jikan, never re-hit TMDB) — `null` is a cached
 * "confirmed no trailer from any source". `source` is kept alongside the id
 * only as debugging metadata; nothing currently reads it back out.
 */
type TrailerSource = "jikan" | "anilist" | "tmdb";
type CachedTrailer = { id: string; source: TrailerSource } | null;
const trailerCache = new Map<string, CachedTrailer>();

type TrailerResolution =
    | { status: "known"; id: string }
    | { status: "checking" }
    | { status: "none" };

type JikanTrailer = {
    youtube_id?: string | null;
    url?: string | null;
    embed_url?: string | null;
};
type JikanPromo = { title?: string | null; trailer?: JikanTrailer | null };

/** Promo titles that actually read as a trailer, vs. e.g. a random clip. */
const JIKAN_TRAILER_TITLE = /trailer|pv|promo|teaser/i;

/**
 * A YouTube video id, safely extracted from a Jikan trailer object. Jikan
 * commonly reports `youtube_id: null` while still providing a working
 * `embed_url` (confirmed live, e.g. `.../embed/-tviZNY6CSw?...`) — so the id
 * is pulled from the embed/watch URL whenever the direct field is missing,
 * rather than requiring `youtube_id` to be present. Only ever returns an id
 * for an actual youtube.com/youtube-nocookie.com URL — the existing player
 * is a YouTube IFrame Player, not a generic embed frame, so anything else
 * isn't something it can play and is treated the same as "no trailer".
 */
function extractYoutubeId(trailer: JikanTrailer | null | undefined): string | null {
    if (!trailer) return null;
    if (trailer.youtube_id) return trailer.youtube_id;

    const embed = trailer.embed_url || trailer.url;
    if (!embed) return null;

    try {
        const url = new URL(embed);
        if (!/(^|\.)youtube(-nocookie)?\.com$/i.test(url.hostname)) return null;

        const embedMatch = url.pathname.match(/\/embed\/([a-zA-Z0-9_-]{6,})/);
        if (embedMatch) return embedMatch[1];

        const watchId = url.searchParams.get("v");
        if (watchId) return watchId;
    } catch {
        return null;
    }

    return null;
}

/**
 * Picks the best usable trailer id out of a Jikan `GET /anime/{id}/videos`
 * response's `data.promo` array (never `episodes`/`music_videos` — this
 * never reads those keys at all, so an episode clip can't be mistaken for a
 * trailer). Promos whose own title reads as an actual
 * trailer/PV/promo/teaser are tried first; ties keep the array's original
 * order, so the pick is deterministic for the same response every time.
 */
function pickJikanTrailerId(payload: unknown): string | null {
    const promos = (payload as { data?: { promo?: JikanPromo[] } } | null)
        ?.data?.promo;

    if (!Array.isArray(promos) || promos.length === 0) return null;

    const ranked = promos
        .map((promo, index) => ({ promo, index }))
        .sort((a, b) => {
            const aScore = JIKAN_TRAILER_TITLE.test(a.promo?.title ?? "")
                ? 0
                : 1;
            const bScore = JIKAN_TRAILER_TITLE.test(b.promo?.title ?? "")
                ? 0
                : 1;
            return aScore - bScore || a.index - b.index;
        });

    for (const { promo } of ranked) {
        const id = extractYoutubeId(promo?.trailer);
        if (id) return id;
    }

    return null;
}

function statusLabel(status: string | null | undefined): string | null {
    return status || null;
}

/** Strip HTML AniList sometimes leaves in `description` (e.g. `<br>`, `<i>`). */
function plainDescription(description: string | undefined): string {
    if (!description) return "";
    return description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

type Position = { top: number; left: number; width: number };

/** Panel width + horizontal placement — prefers the hovered card's right
 *  side, falls back to its left, and always stays clamped inside the
 *  viewport. Purely a function of the card's rect and the viewport. */
function computeLeftAndWidth(rect: DOMRect): { left: number; width: number } {
    const vw = window.innerWidth;
    const isTablet = vw < 900;
    const width = Math.min(isTablet ? 310 : 400, vw - MARGIN * 2);

    const cardCenterX = rect.left + rect.width / 2;
    const leftThird = vw / 3;
    const rightThirdStart = vw - vw / 3;
    const spaceRight = vw - rect.right;
    const spaceLeft = rect.left;

    let left: number;

    if (cardCenterX <= leftThird && spaceRight >= width + MARGIN) {
        left = rect.right + MARGIN;
    } else if (cardCenterX >= rightThirdStart && spaceLeft >= width + MARGIN) {
        left = rect.left - width - MARGIN;
    } else if (spaceRight >= width + MARGIN) {
        left = rect.right + MARGIN;
    } else if (spaceLeft >= width + MARGIN) {
        left = rect.left - width - MARGIN;
    } else {
        left = cardCenterX - width / 2;
    }

    left = Math.max(MARGIN, Math.min(left, vw - width - MARGIN));
    return { left, width };
}

function computeTop(rect: DOMRect, height: number): number {
    const vh = window.innerHeight;
    let top = rect.top + rect.height / 2 - height / 2;
    top = Math.max(MARGIN, Math.min(top, vh - height - MARGIN));
    return top;
}

/**
 * The Z-Anime-style floating hover preview. Rendered via a portal to
 * `document.body` so it can float beside the hovered card — escaping any
 * `overflow:hidden` / `overflow-x:auto` row-scroller ancestor — without ever
 * pushing grid/row layout. Appears instantly with the anime's info; the
 * trailer (when one exists) initializes immediately alongside it and only
 * the video area transitions once it's ready.
 */
export default function AnimeCardHoverPreview({
    anime,
    anchorElement,
    reducedMotion,
}: AnimeCardHoverPreviewProps) {
    const panelRef = useRef<HTMLDivElement>(null);
    const videoHostRef = useRef<HTMLDivElement>(null);

    const [position, setPosition] = useState<Position>(() => {
        const rect = anchorElement.getBoundingClientRect();
        const { left, width } = computeLeftAndWidth(rect);
        return { top: computeTop(rect, HEIGHT_ESTIMATE), left, width };
    });

    const [trailer, setTrailer] = useState<TrailerResolution>(() => {
        // Jikan goes first (see the resolution effect below), so even an
        // already-known AniList `trailerId` can't be used as an instant
        // shortcut here the way it used to be — only a previously-resolved
        // cache entry (from any source, this session) can skip straight to
        // "known" without a fetch.
        const cached = trailerCache.get(anime.id);
        if (cached !== undefined) {
            return cached ? { status: "known", id: cached.id } : { status: "none" };
        }

        return { status: "checking" };
    });

    const [playerReady, setPlayerReady] = useState(false);
    const [playerErrored, setPlayerErrored] = useState(false);

    // Reposition on resize/scroll (row-scrollers scroll internally, so this
    // is registered on the capture phase) by re-measuring the live card —
    // never a stale rect — so the preview keeps following it.
    useEffect(() => {
        const recompute = () => {
            const rect = anchorElement.getBoundingClientRect();
            const { left, width } = computeLeftAndWidth(rect);
            const height = panelRef.current?.getBoundingClientRect().height ?? HEIGHT_ESTIMATE;
            setPosition({ top: computeTop(rect, height), left, width });
        };

        recompute();
        window.addEventListener("resize", recompute);
        window.addEventListener("scroll", recompute, true);

        return () => {
            window.removeEventListener("resize", recompute);
            window.removeEventListener("scroll", recompute, true);
        };
    }, [anchorElement]);

    // The panel's real height isn't known until it renders, and grows once
    // a video block is added — re-clamp against the viewport whenever that
    // happens (this also fixes the very first paint's HEIGHT_ESTIMATE guess).
    useLayoutEffect(() => {
        if (!panelRef.current) return;

        const rect = anchorElement.getBoundingClientRect();
        const height = panelRef.current.getBoundingClientRect().height;
        const top = computeTop(rect, height);

        setPosition((prev) => (Math.abs(prev.top - top) > 1 ? { ...prev, top } : prev));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [trailer.status]);

    // Resolve a trailer: Jikan (MAL) first, then AniList's own id (free —
    // no fetch), then a lazy TMDB lookup — the first one to produce a real
    // id wins and every later step is skipped entirely. Fired only now, on
    // preview-open, never prefetched for a whole grid; cached per anime id
    // once resolved (see `trailerCache` above) so a re-hover never repeats
    // any of these lookups.
    useEffect(() => {
        // Both the cached-result case and (previously) the AniList-known
        // case are already reflected by the initial state above — only a
        // genuine cache miss needs a resolution pass here.
        if (trailer.status !== "checking") return;

        let cancelled = false;
        const controllers: AbortController[] = [];

        // Same bound used for both remaining network steps (Jikan, then —
        // only if Jikan and AniList both come up empty — TMDB). This is the
        // pre-existing TMDB ceiling, unchanged; Jikan reuses the identical
        // value rather than inventing a second arbitrary number. Neither
        // step waits on the other beyond its own genuine network time — no
        // added delay is ever inserted between them.
        const STEP_TIMEOUT_MS = 2000;

        const resolve = async () => {
            // 1. Jikan — only attempted when a MAL id is actually known;
            // otherwise this step is skipped immediately (no wasted
            // request) and resolution falls straight through to AniList.
            const malId = anime.idMal;

            if (Number.isInteger(malId) && (malId as number) > 0) {
                const jikanController = new AbortController();
                controllers.push(jikanController);
                const jikanTimeout = window.setTimeout(
                    () => jikanController.abort(),
                    STEP_TIMEOUT_MS
                );

                try {
                    const response = await fetch(
                        `https://api.jikan.moe/v4/anime/${malId}/videos`,
                        { signal: jikanController.signal }
                    );

                    if (response.ok) {
                        const data: unknown = await response.json();
                        const id = pickJikanTrailerId(data);

                        if (id) {
                            trailerCache.set(anime.id, { id, source: "jikan" });
                            if (!cancelled) setTrailer({ status: "known", id });
                            return;
                        }
                    }
                } catch {
                    // Network failure, timeout, or malformed JSON — Jikan
                    // simply didn't have a usable trailer; fall through to
                    // AniList exactly as if it had returned none at all.
                } finally {
                    window.clearTimeout(jikanTimeout);
                }
            }

            if (cancelled) return;

            // 2. AniList — already resolved on `anime.trailerId` by the
            // caller's own AniList query; nothing to fetch here at all.
            if (anime.trailerId) {
                trailerCache.set(anime.id, {
                    id: anime.trailerId,
                    source: "anilist",
                });
                if (!cancelled) {
                    setTrailer({ status: "known", id: anime.trailerId });
                }
                return;
            }

            // 3. TMDB — existing fallback, unchanged 2-second ceiling.
            const tmdbController = new AbortController();
            controllers.push(tmdbController);
            const tmdbTimeout = window.setTimeout(
                () => tmdbController.abort(),
                STEP_TIMEOUT_MS
            );

            try {
                const params = new URLSearchParams({ title: anime.title });
                if (anime.year) params.set("year", String(anime.year));

                const response = await fetch(
                    `/api/anime/trailer?${params.toString()}`,
                    { signal: tmdbController.signal }
                );
                const data: { trailerId?: string | null } = response.ok
                    ? await response.json()
                    : { trailerId: null };
                const id =
                    typeof data.trailerId === "string" ? data.trailerId : null;

                trailerCache.set(
                    anime.id,
                    id ? { id, source: "tmdb" } : null
                );
                if (!cancelled) {
                    setTrailer(id ? { status: "known", id } : { status: "none" });
                }
            } catch {
                trailerCache.set(anime.id, null);
                if (!cancelled) setTrailer({ status: "none" });
            } finally {
                window.clearTimeout(tmdbTimeout);
            }
        };

        resolve().catch(() => {
            if (!cancelled) setTrailer({ status: "none" });
        });

        return () => {
            cancelled = true;
            controllers.forEach((controller) => controller.abort());
        };
        // Runs once per mount: `trailer.status` is only read here to decide
        // whether the initial state already resolved it (see the lazy
        // useState initializer above) — it deliberately isn't a dependency,
        // since this effect's own setTrailer() must not re-trigger it.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [anime.id, anime.idMal, anime.title, anime.trailerId, anime.year]);

    const trailerId = trailer.status === "known" ? trailer.id : null;
    // The video block (art + eventually the player) appears as soon as a
    // trailer is confirmed to exist — whether that's instant (AniList) or a
    // moment later (TMDB fallback). Never shown while still checking, so
    // titles with no trailer at all never flash a loading state for one.
    const showVideoBlock = Boolean(trailerId);
    const mountVideo = showVideoBlock && !reducedMotion && !playerErrored;

    // Mount the YouTube IFrame Player as soon as a trailer id is confirmed —
    // no delay. Every trailer goes through the exact same state machine:
    //
    //   onReady -> unMute() + setVolume(100) + playVideo() (never mute() first)
    //   onStateChange -> the moment the player actually reports PLAYING or
    //     BUFFERING, that IS the browser's real decision — accept it as final
    //     (whether that means audible or the browser/ad quietly muted it) and
    //     cancel the fallback check immediately, with no added wait.
    //   fallback timer -> the API has no "autoplay was blocked" event; a
    //     blocked attempt just leaves the player sitting unstarted forever
    //     with no event at all, so a bounded check is the only way to notice
    //     that silence — but onStateChange (above) already resolves, and
    //     cancels this, the moment real playback starts, so it only ever
    //     fires for a genuinely stalled attempt. Measured against real
    //     videos, ordinary buffering before the first PLAYING/BUFFERING
    //     state reliably lands well under 500ms; a too-short bound here (an
    //     earlier version used ~250ms) races that natural buffering time and
    //     force-mutes videos that were about to play audibly on their own a
    //     moment later — which is what actually caused "some trailers play
    //     with sound, some don't": not a blocked attempt, but this timer
    //     winning a race it should never have been close to.
    //
    // This one `resolved` flag guarantees the success path and the fallback
    // path can't both fire (or fire twice) for the same player.
    //
    // The YT API replaces its target element with its own <iframe>, outside
    // React's knowledge — handing it `videoHostRef.current` directly would
    // leave React holding a stale reference to a node YT already removed,
    // which throws on unmount. Instead we hand YT a plain DOM node created
    // and owned entirely outside React, mounted inside the (React-owned,
    // always-empty-to-React) host div — so unmounting the host is always a
    // single safe `removeChild`, whatever YT did to its contents. Every
    // hover gets a brand-new `player`/`resolved`/`fallbackTimer` in its own
    // closure, so a previous card's player can never affect the next one's.
    useEffect(() => {
        if (!mountVideo || !trailerId || !videoHostRef.current) return;

        const host = videoHostRef.current;
        const mountPoint = document.createElement("div");
        host.appendChild(mountPoint);

        let cancelled = false;
        let resolved = false;
        let player: YouTubePlayer | null = null;
        let fallbackTimer: number | null = null;

        const clearFallbackTimer = () => {
            if (fallbackTimer !== null) {
                window.clearTimeout(fallbackTimer);
                fallbackTimer = null;
            }
        };

        loadYouTubeIframeApi()
            .then((YT) => {
                if (cancelled) return;

                player = new YT.Player(mountPoint, {
                    videoId: trailerId,
                    host: "https://www.youtube-nocookie.com",
                    playerVars: {
                        autoplay: 1,
                        mute: 0,
                        controls: 0,
                        modestbranding: 1,
                        rel: 0,
                        playsinline: 1,
                        iv_load_policy: 3,
                        fs: 0,
                        disablekb: 1,
                        origin: window.location.origin,
                    },
                    events: {
                        onReady: (event) => {
                            if (cancelled) return;

                            setPlayerReady(true);

                            // Keyboard/focus hygiene: the trailer is a
                            // passive backdrop, never a focus stop.
                            const iframe = event.target.getIframe();
                            iframe.tabIndex = -1;
                            iframe.setAttribute("aria-hidden", "true");

                            // The one and only playback attempt: unmuted,
                            // full volume, immediately. Never muted first.
                            event.target.unMute();
                            event.target.setVolume(100);
                            event.target.playVideo();

                            // Safety net only — see the block comment above
                            // this effect for why this can't be much shorter
                            // without misfiring on ordinary buffering.
                            fallbackTimer = window.setTimeout(() => {
                                if (resolved || cancelled || !player) return;
                                resolved = true;
                                player.mute();
                                player.playVideo();
                            }, 1000);
                        },
                        onStateChange: (event) => {
                            if (resolved || cancelled) return;

                            if (
                                event.data === YT.PlayerState.PLAYING ||
                                event.data === YT.PlayerState.BUFFERING
                            ) {
                                // Real playback is underway — the browser's
                                // autoplay decision (audible or not) is final;
                                // stop waiting immediately.
                                resolved = true;
                                clearFallbackTimer();
                            }
                        },
                        onError: () => {
                            if (cancelled) return;
                            setPlayerErrored(true);
                        },
                    },
                });
            })
            .catch(() => {
                if (!cancelled) setPlayerErrored(true);
            });

        return () => {
            cancelled = true;
            clearFallbackTimer();
            try {
                player?.destroy();
            } catch {
                /* player never finished initialising — nothing to tear down */
            }
            // Defensive: guarantee the host is empty before React might
            // remove it (or before the next effect run re-populates it).
            host.innerHTML = "";
        };
    }, [mountVideo, trailerId]);

    if (typeof document === "undefined") return null;

    const rating = formatScore(anime.score);
    const status = statusLabel(anime.status);
    const description = plainDescription(anime.description);
    const backdrop = anime.banner || anime.image;
    const isLoadingVideo = showVideoBlock && mountVideo && !playerReady;
    const genres = anime.genres?.slice(0, 5) ?? [];

    return createPortal(
        <div
            ref={panelRef}
            className="anime-card-preview"
            style={{
                top: position.top,
                left: position.left,
                width: position.width,
            }}
        >
            {showVideoBlock && (
                <div className="anime-card-preview-video-block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        className="anime-card-preview-video-backdrop"
                        src={backdrop}
                        alt=""
                        draggable={false}
                    />

                    {mountVideo && (
                        <div className="anime-card-preview-video" ref={videoHostRef} />
                    )}

                    {isLoadingVideo && (
                        <div className="anime-card-preview-loading">Loading...</div>
                    )}
                </div>
            )}

            <div className="anime-card-preview-content">
                <div className="anime-card-preview-top">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        className="anime-card-preview-poster"
                        src={anime.image}
                        alt=""
                        draggable={false}
                    />

                    <div className="anime-card-preview-heading">
                        {(status || rating) && (
                            <div className="anime-card-preview-badges">
                                {status && (
                                    <span className="anime-card-preview-badge anime-card-preview-status">
                                        {status}
                                    </span>
                                )}

                                {rating && (
                                    <span className="anime-card-preview-badge anime-card-preview-score">
                                        <span className="anime-card-star">★</span>
                                        {rating}
                                    </span>
                                )}
                            </div>
                        )}

                        <h3 className="anime-card-preview-title">{anime.title}</h3>
                    </div>
                </div>

                {genres.length > 0 && (
                    <div className="anime-card-preview-genres">
                        {genres.map((genre) => (
                            <span key={genre} className="anime-card-preview-genre-pill">
                                {genre}
                            </span>
                        ))}
                    </div>
                )}

                {description && (
                    <p className="anime-card-preview-desc">{description}</p>
                )}

                <dl className="anime-card-preview-meta">
                    {anime.format && (
                        <div>
                            <dt>Format</dt>
                            <dd>{anime.format}</dd>
                        </div>
                    )}
                    {anime.year && (
                        <div>
                            <dt>Year</dt>
                            <dd>{anime.year}</dd>
                        </div>
                    )}
                    {anime.episodes && anime.format?.toUpperCase() !== "MOVIE" ? (
                        <div>
                            <dt>Episodes</dt>
                            <dd>{anime.episodes} eps</dd>
                        </div>
                    ) : null}
                    {anime.studios && anime.studios.length > 0 && (
                        <div>
                            <dt>Studio</dt>
                            <dd>{anime.studios[0]}</dd>
                        </div>
                    )}
                </dl>
            </div>
        </div>,
        document.body
    );
}
