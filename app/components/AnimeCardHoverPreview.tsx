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
     * Cursor position (`clientX`/`clientY`) at the moment hover began,
     * captured from the real `onMouseEnter` event by the caller. Seeds the
     * very first frame so the preview appears exactly where the pointer
     * entered instead of jumping in from a default position.
     */
    initialPointer: { x: number; y: number };
    reducedMotion: boolean;
};

const MARGIN = 12;
/** Cursor-to-preview gap, per the 15–20px target. */
const POINTER_OFFSET = 18;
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

type Point = { x: number; y: number };

/** Panel width — desktop vs. tablet, clamped to the viewport. Purely a
 *  function of viewport width (unchanged from the previous card-anchored
 *  sizing; only the left/top placement logic below moved from "relative to
 *  the card" to "relative to the cursor"). */
function computeWidth(): number {
    const vw = window.innerWidth;
    const isTablet = vw <= 1023;
    return Math.min(isTablet ? 310 : 360, vw - MARGIN * 2);
}

/**
 * Extra clearance required before flipping back to the default side, on top
 * of the space merely being technically sufficient again. Without this, a
 * cursor sitting near the flip threshold flickers the panel between the two
 * sides every frame — confirmed live: with a cursor hovering a few pixels
 * either side of the exact boundary, the panel visibly snapped between
 * "below" and "above" repeatedly. A one-directional threshold (flip
 * instantly, un-flip instantly) can't fix this on its own; the fix is
 * classic UI hysteresis — cheap to fall into a flipped state, comparatively
 * costly to leave it, exactly enough to absorb ordinary hand tremor.
 */
const FLIP_HYSTERESIS = 30;

/** Mutable per-preview memory of which side each axis is currently flipped
 *  to, so `computeTargetPosition` can apply hysteresis across calls. */
type FlipState = { x: boolean; y: boolean };

/**
 * Cursor-relative placement, offset by `POINTER_OFFSET` so the panel never
 * sits directly under the pointer. Defaults to the cursor's bottom-right;
 * flips to the left when there's no room on the right, and above when
 * there's no room below — then a hard clamp guarantees it never leaves the
 * viewport regardless of how those flips land (e.g. a viewport narrower than
 * the panel itself). `flipState` is read AND written here (hysteresis needs
 * to remember the previous decision) — callers own the ref it lives in.
 */
function computeTargetPosition(
    cursor: Point,
    width: number,
    height: number,
    flipState: FlipState
): Point {
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Horizontal: default is to the right of the cursor.
    if (!flipState.x) {
        if (cursor.x + POINTER_OFFSET + width > vw - MARGIN) {
            flipState.x = true;
        }
    } else if (cursor.x + POINTER_OFFSET + width <= vw - MARGIN - FLIP_HYSTERESIS) {
        flipState.x = false;
    }
    const x = flipState.x
        ? cursor.x - POINTER_OFFSET - width
        : cursor.x + POINTER_OFFSET;

    // Vertical: default is below the cursor.
    if (!flipState.y) {
        if (cursor.y + POINTER_OFFSET + height > vh - MARGIN) {
            flipState.y = true;
        }
    } else if (cursor.y + POINTER_OFFSET + height <= vh - MARGIN - FLIP_HYSTERESIS) {
        flipState.y = false;
    }
    const y = flipState.y
        ? cursor.y - POINTER_OFFSET - height
        : cursor.y + POINTER_OFFSET;

    return {
        x: Math.max(MARGIN, Math.min(x, vw - width - MARGIN)),
        y: Math.max(MARGIN, Math.min(y, vh - height - MARGIN)),
    };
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
    initialPointer,
    reducedMotion,
}: AnimeCardHoverPreviewProps) {
    const panelRef = useRef<HTMLDivElement>(null);
    const videoHostRef = useRef<HTMLDivElement>(null);

    // High-frequency pointer position, tracked outside React state entirely
    // (see the mousemove effect below) so cursor movement never triggers a
    // rerender — only the rAF loop further down reads this, every frame.
    const pointerRef = useRef<Point>(initialPointer);
    // The panel's actual rendered height, refreshed only when its content
    // shape actually changes (video block appearing/disappearing) rather
    // than measured on every animation frame.
    const panelHeightRef = useRef(HEIGHT_ESTIMATE);
    // Which side each axis is currently flipped to — see `FLIP_HYSTERESIS`
    // for why this needs to persist across frames rather than being
    // recomputed from scratch every time.
    const flipStateRef = useRef<FlipState>({ x: false, y: false });
    // The currently-animated (LERPed) position — read and written only by
    // the rAF loop; seeded synchronously below so the very first paint
    // already sits at the real cursor position, not the origin. A fresh,
    // throwaway flip-state (not `flipStateRef.current` — reading a ref
    // during render is disallowed) is fine here: this one-time initial
    // computation always starts unflipped regardless.
    const animatedPosRef = useRef<Point>(
        computeTargetPosition(initialPointer, computeWidth(), HEIGHT_ESTIMATE, {
            x: false,
            y: false,
        })
    );

    const [width, setWidth] = useState(() => computeWidth());
    const widthRef = useRef(width);

    // Apply the seeded initial position synchronously, before the browser
    // paints — otherwise the wrapper would flash at its CSS origin (top:0;
    // left:0) for one frame until the rAF loop's first tick (which only
    // runs after paint) catches up.
    useLayoutEffect(() => {
        const wrapper = panelRef.current;
        if (!wrapper) return;
        const { x, y } = animatedPosRef.current;
        wrapper.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        // Mount-only: this is purely the pre-paint seed (refs, so exempt
        // from the deps list) — the rAF loop takes over for every
        // subsequent frame.
    }, []);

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

    // True only once the API reports real PLAYING/BUFFERING. Until then, the
    // backdrop image stays opaque over the (already-mounted) iframe so the
    // visitor never sees YouTube's own unstarted-video chrome (title,
    // channel avatar, big play button, suggested-video thumbnail card) —
    // legitimate purely because it's our own overlay's reveal timing based
    // on the official IFrame API state, not anything done to YouTube's DOM.
    const [playerPlaying, setPlayerPlaying] = useState(false);
    const [playerErrored, setPlayerErrored] = useState(false);

    // Track the live cursor position in a ref only — updating React state on
    // every mousemove would rerender the whole preview (badges, genres,
    // description, meta list) dozens of times a second for no reason. The
    // rAF loop below is the only reader.
    useEffect(() => {
        const handleMouseMove = (event: MouseEvent) => {
            pointerRef.current = { x: event.clientX, y: event.clientY };
        };

        window.addEventListener("mousemove", handleMouseMove);
        return () => window.removeEventListener("mousemove", handleMouseMove);
    }, []);

    // Panel width only changes on an actual viewport resize (tablet/desktop
    // breakpoint) — cheap enough to hold as real state so the CSS box itself
    // updates, mirrored into a ref so the rAF loop always reads the latest
    // value without needing to restart the animation loop on resize.
    useEffect(() => {
        const handleResize = () => {
            const next = computeWidth();
            widthRef.current = next;
            setWidth(next);
        };

        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    // The panel's real height isn't known until it renders, and grows once
    // a video block is added — re-measure whenever that happens (this also
    // corrects the very first paint's HEIGHT_ESTIMATE guess). Feeds the rAF
    // loop below rather than triggering a reposition itself.
    useLayoutEffect(() => {
        if (!panelRef.current) return;
        panelHeightRef.current =
            panelRef.current.getBoundingClientRect().height || HEIGHT_ESTIMATE;
    }, [trailer.status]);

    // Smoothly follow the cursor: every frame, LERP the animated position a
    // fraction of the way toward the current target (cursor + offset,
    // viewport-clamped) and write it straight to the DOM via `transform` —
    // no React state, no layout-triggering writes (`transform` is
    // compositor-only), so this never causes a rerender or forces a reflow.
    // Position lives on a dedicated wrapper (see the render below) so it
    // never fights the panel's own CSS entrance animation, which also
    // animates `transform`.
    useEffect(() => {
        let rafId: number;
        const lerpFactor = reducedMotion ? 1 : 0.22;

        const tick = () => {
            const target = computeTargetPosition(
                pointerRef.current,
                widthRef.current,
                panelHeightRef.current,
                flipStateRef.current
            );

            const current = animatedPosRef.current;
            const nextX = current.x + (target.x - current.x) * lerpFactor;
            const nextY = current.y + (target.y - current.y) * lerpFactor;
            animatedPosRef.current = { x: nextX, y: nextY };

            const wrapper = panelRef.current;
            if (wrapper) {
                wrapper.style.transform = `translate3d(${nextX}px, ${nextY}px, 0)`;
            }

            rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(rafId);
    }, [reducedMotion]);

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
    //   onAutoplayBlocked -> the official IFrame API signal that the browser
    //     rejected that unmuted attempt outright (Chrome's autoplay policy,
    //     most commonly) — triggers the muted retry immediately, no need to
    //     wait out the fallback timer below once we actually know.
    //   onStateChange -> the moment the player actually reports PLAYING or
    //     BUFFERING, that IS the browser's real decision — accept it as final
    //     (whether that means audible, or muted via the retry below) and
    //     reveal the video. This is the ONLY place `resolved` is ever set —
    //     see the bug note below for why.
    //   fallback timer -> a second, time-based safety net for the (rarer)
    //     case where the browser blocks playback without ever firing
    //     onAutoplayBlocked at all (confirmed to happen on some
    //     browser/extension combinations) — same muted retry, just later.
    //     onStateChange already resolves, and cancels this, the moment real
    //     playback starts, so it only ever fires for a genuinely stalled
    //     attempt. Measured against real videos, ordinary buffering before
    //     the first PLAYING/BUFFERING state reliably lands well under
    //     500ms; a too-short bound here (an earlier version used ~250ms)
    //     races that natural buffering time and force-mutes videos that
    //     were about to play audibly on their own a moment later.
    //
    // BUG FIXED: the muted-retry path used to set `resolved = true` itself,
    // the instant it fired — before the retry's `playVideo()` had produced
    // any real result. That pre-emptively satisfied onStateChange's `if
    // (resolved) return` guard, so the PLAYING/BUFFERING event the retry
    // itself went on to produce was silently discarded — `setPlayerPlaying`
    // never ran, the backdrop never faded out, and the preview sat on
    // "Loading…" forever whenever the initial unmuted attempt was blocked
    // (i.e. on essentially every hover with no prior page interaction).
    // `resolved` now belongs exclusively to onStateChange; the retry paths
    // only ever attempt playback, never claim success on its behalf.
    // `fallbackAttempted` (a separate flag) just stops the retry itself from
    // firing twice if both onAutoplayBlocked and the timer end up racing.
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
        // Set ONLY by onStateChange, on confirmed PLAYING/BUFFERING — see
        // the block comment above this effect for why the retry paths below
        // must never set this themselves.
        let resolved = false;
        let fallbackAttempted = false;
        let player: YouTubePlayer | null = null;
        let fallbackTimer: number | null = null;

        const clearFallbackTimer = () => {
            if (fallbackTimer !== null) {
                window.clearTimeout(fallbackTimer);
                fallbackTimer = null;
            }
        };

        // The unmuted attempt was rejected — retry muted (browsers
        // universally allow muted autoplay). This only ATTEMPTS playback;
        // onStateChange is still the sole authority on whether it worked.
        // Guarded so onAutoplayBlocked and the fallback timer can't both
        // trigger a second, redundant retry.
        //
        // Deliberately NOT guarded on `resolved`: BUFFERING can fire (and
        // already has, by the time onAutoplayBlocked arrives) for an
        // attempt the browser is about to block anyway — confirmed live,
        // the player sat on YouTube's own paused/branded screen for several
        // seconds after a BUFFERING blip before recovering on its own.
        // `resolved` only means "we've shown the video once, not necessarily
        // that it's actually sustaining playback" — onAutoplayBlocked is a
        // stronger, later, more authoritative signal from YouTube itself
        // and must still be able to trigger the real fix (mute + retry)
        // even after an earlier blip already flipped `resolved`.
        const attemptMutedFallback = () => {
            if (cancelled || !player || fallbackAttempted) return;
            fallbackAttempted = true;
            clearFallbackTimer();
            player.mute();
            player.playVideo();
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

                            // Keyboard/focus hygiene: the trailer is a
                            // passive backdrop, never a focus stop.
                            const iframe = event.target.getIframe();
                            iframe.tabIndex = -1;
                            iframe.setAttribute("aria-hidden", "true");

                            // The first playback attempt: unmuted, full
                            // volume, immediately. Never muted first.
                            event.target.unMute();
                            event.target.setVolume(100);
                            event.target.playVideo();

                            // Time-based safety net — see the block comment
                            // above this effect for why this can't be much
                            // shorter without misfiring on ordinary
                            // buffering, and why it only ever ATTEMPTS a
                            // retry rather than declaring success itself.
                            fallbackTimer = window.setTimeout(() => {
                                attemptMutedFallback();
                            }, 1000);
                        },
                        onAutoplayBlocked: () => {
                            if (cancelled) return;
                            // Official signal the unmuted attempt was
                            // rejected — retry muted right away instead of
                            // waiting out the fallback timer above.
                            attemptMutedFallback();
                        },
                        onStateChange: (event) => {
                            if (resolved || cancelled) return;

                            if (
                                event.data === YT.PlayerState.PLAYING ||
                                event.data === YT.PlayerState.BUFFERING
                            ) {
                                // Real playback is underway — whether from
                                // the initial unmuted attempt or the muted
                                // retry, this IS the browser's final
                                // decision. This is the only place `resolved`
                                // is ever set.
                                resolved = true;
                                clearFallbackTimer();
                                setPlayerPlaying(true);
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
    // See the `playerPlaying` state comment above for why this stays true
    // until real playback starts, not just once the player object exists.
    const isLoadingVideo = showVideoBlock && mountVideo && !playerPlaying;
    const genres = anime.genres?.slice(0, 5) ?? [];

    return createPortal(
        // Positioning lives on this outer wrapper (imperative `transform`,
        // written directly by the rAF loop above) so it never fights the
        // inner `.anime-card-preview`'s own CSS entrance animation, which
        // also animates `transform` (scale) — both need that property, so
        // each owns its own element instead of racing on one.
        <div
            ref={panelRef}
            className="anime-card-preview-position"
            style={{ width }}
        >
            <div className="anime-card-preview">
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
                        <div
                            className={`anime-card-preview-video${
                                playerPlaying ? " is-visible" : ""
                            }`}
                            ref={videoHostRef}
                        />
                    )}

                    {isLoadingVideo && (
                        <div className="anime-card-preview-loading" role="status" aria-label="Loading preview video">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#c29b68] animate-pulse" aria-hidden="true" />
                            <span>PREVIEW LOADING</span>
                        </div>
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
            </div>
        </div>,
        document.body
    );
}
