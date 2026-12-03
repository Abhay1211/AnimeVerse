"use client";

import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import PlaybackSurface from "./PlaybackSurface";
import { AnimeVerseLoader } from "./ui/AnimeVerseLoader";
import type {
    VideoSourceKind,
    VideoSubtitle,
} from "../lib/providers/types";
import type { WatchSeason } from "../data/anime";

/**
 * VideoPlayer — the framed player boundary on the watch page.
 *
 *   VideoPlayer
 *     ├── playback surface   → <PlaybackSurface> (swappable; iframe today)
 *     └── controls layer     → owned by AnimeVerseVideoPlayer for direct media;
 *                              iframe providers continue drawing their own controls.
 *
 * What this component owns and will keep owning across a playback swap:
 *   - the 16:9 framed container (radius / border / black bg)
 *   - the poster + "tap to start" gate (also defers loading the embed)
 *   - upstream loading / error / no-source states
 *   - page-level fullscreen of the container (Fullscreen API)
 *   - the language badge
 *
 * It deliberately renders NO fake scrubber / play / settings controls over the
 * cross-origin iframe.
 */

export type PlayerLanguage = "sub" | "dub";

type VideoPlayerProps = {
    /**
     * A full, ready-to-embed cross-origin URL resolved by the provider layer
     * (e.g. the source returned from /api/anime/watch).
     */
    src?: string | null;

    /**
     * Identifies the playback target being watched (e.g.
     * `${animeId}:${episode}:${type}`) — NOT which provider is currently
     * serving it. A change here means the user picked a genuinely different
     * episode/language and the poster/play gate should reappear. `src`
     * changing on its own (same target, automatic provider failover to the
     * next candidate) must NOT re-gate playback behind another manual play
     * click — the whole point of failover is that it requires no user
     * action. Defaults to `src` so callers that don't pass it keep the
     * original per-URL behavior.
     */
    sessionKey?: string | null;

    /** How the resolved source should be mounted by PlaybackSurface. */
    sourceKind?: VideoSourceKind;
    isHLS?: boolean;

    /**
     * Per-source iframe `sandbox` override, forwarded to PlaybackSurface.
     * `undefined` keeps its default sandbox; `null` omits the attribute.
     */
    iframeSandbox?: string | null;

    /** Audio language used for the badge. */
    language?: PlayerLanguage;

    /** Poster shown behind the play gate, before the embed is loaded. */
    poster?: string | null;

    /** Resolver-provided WebVTT-compatible subtitle tracks. */
    subtitles?: VideoSubtitle[];

    /** Short label announced on the play button, e.g. "Episode 5". */
    title?: string;

    /** True while the source is still being resolved upstream. */
    loading?: boolean;

    /** Upstream error message, if the source could not be resolved. */
    error?: string | null;

    /**
     * Fired at most once per source if an "iframe" source starts (the user
     * pressed play) but never actually finishes loading — either its native
     * `onError` fires, or it simply never fires `onLoad` within a generous
     * window. This says nothing about cross-origin *content* (we can't see
     * that), only that the embed itself failed to initialize — the caller
     * can use this to fail over to another provider.
     */
    onSourceUnavailable?: () => void;

    /** Episode navigation controls for the player surface (direct & synchronized iframe). */
    onPreviousEpisode?: () => void;
    onNextEpisode?: () => void;
    onSelectEpisode?: (targetEpisode: number) => void;
    onSelectSeason?: (seasonId: string, episodeNumber: number) => void;
    currentEpisode?: number;
    totalEpisodes?: number;
    hasNextEpisode?: boolean;
    nextEpisode?: number;
    animeId?: string;
    seasons?: WatchSeason[];
    idMal?: number | null;
    tmdbId?: number | null;
    resumeTime?: number | null;
    autoSkip?: boolean;
    autoSkipIntro?: boolean;
    autoSkipOutro?: boolean;
    autoSkipPrefsLoaded?: boolean;
    autoPlay?: boolean;
    /** True when the current episode started via Auto Play Next rather than manual selection. */
    autoAdvance?: boolean;
    /** Request fullscreen restoration when mounted or reloaded (e.g. cross-episode auto advance). */
    restoreFullscreen?: boolean;
    onFullscreenRestored?: () => void;
    onStartPlayback?: () => void;
    onPlaybackEnded?: () => void;
    onPlaybackReady?: (duration: number) => void;
    onPlaybackTimeUpdate?: (currentTime: number, duration: number) => void;
    onPlaybackPause?: (currentTime: number, duration: number) => void;
};

function PlayIcon({ className }: { className?: string }) {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
        >
            <path d="M8 5.14v13.72a1 1 0 0 0 1.54.84l10.79-6.86a1 1 0 0 0 0-1.68L9.54 4.3A1 1 0 0 0 8 5.14Z" />
        </svg>
    );
}

function PrevEpisodeIcon({ className }: { className?: string }) {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
        >
            <path d="M6 5a1 1 0 0 1 1 1v12a1 1 0 1 1-2 0V6a1 1 0 0 1 1-1Z" />
            <path d="M18.7 5.16a1 1 0 0 1 .5.87v11.94a1 1 0 0 1-1.54.84L9 13.03a1.15 1.15 0 0 1 0-1.96l8.66-5.78a1 1 0 0 1 1.04-.13Z" />
        </svg>
    );
}

function NextEpisodeIcon({ className }: { className?: string }) {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
        >
            <path d="M18 5a1 1 0 0 0-1 1v12a1 1 0 1 0 2 0V6a1 1 0 0 0-1-1Z" />
            <path d="M5.3 5.16a1 1 0 0 0-.5.87v11.94a1 1 0 0 0 1.54.84L15 13.03a1.15 1.15 0 0 0 0-1.96L6.34 5.29a1 1 0 0 0-1.04-.13Z" />
        </svg>
    );
}

function ReloadIcon({ className }: { className?: string }) {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M3 12a9 9 0 1 0 3-6.7" />
            <path d="M3 4v4h4" />
        </svg>
    );
}

function ExpandIcon({ className }: { className?: string }) {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3" />
        </svg>
    );
}

function CollapseIcon({ className }: { className?: string }) {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3m13-5h-3a2 2 0 0 0-2 2v3" />
        </svg>
    );
}



export default function VideoPlayer({
    src,
    sessionKey,
    sourceKind = "iframe",
    isHLS = false,
    iframeSandbox,
    language = "sub",
    poster,
    subtitles,
    title,
    loading = false,
    error = null,
    onSourceUnavailable,
    onPreviousEpisode,
    onNextEpisode,
    onSelectEpisode,
    onSelectSeason,
    currentEpisode,
    totalEpisodes,
    hasNextEpisode,
    nextEpisode,
    animeId,
    seasons,
    idMal,
    tmdbId,
    resumeTime,
    autoSkip,
    autoSkipIntro,
    autoSkipOutro,
    autoSkipPrefsLoaded,
    autoPlay = false,
    autoAdvance = false,
    restoreFullscreen = false,
    onFullscreenRestored,
    onStartPlayback,
    onPlaybackEnded,
    onPlaybackReady,
    onPlaybackTimeUpdate,
    onPlaybackPause,
}: VideoPlayerProps) {
    const embedUrl = useMemo(() => {
        const trimmed = src?.trim();
        return trimmed ? trimmed : null;
    }, [src]);

    const playbackSessionKey = sessionKey ?? embedUrl;

    const containerRef = useRef<HTMLDivElement>(null);
    const restoredFullscreenRef = useRef(false);

    const [started, setStarted] = useState(autoPlay);
    const [quietAutoAdvance, setQuietAutoAdvance] = useState(autoAdvance);
    const [frameLoaded, setFrameLoaded] = useState(false);
    const [reloadToken, setReloadToken] = useState(0);
    const [isFullscreen, setIsFullscreen] = useState(() => {
        if (typeof document === "undefined") return false;
        const doc = document as Document & {
            webkitFullscreenElement?: Element;
            mozFullScreenElement?: Element;
            msFullscreenElement?: Element;
        };
        return Boolean(
            doc.fullscreenElement ||
            doc.webkitFullscreenElement ||
            doc.mozFullScreenElement ||
            doc.msFullscreenElement
        );
    });

    // Reset transient player state when the underlying source changes.
    // (React's "adjust state during render" pattern — no effect needed.)
    const [trackedUrl, setTrackedUrl] = useState(embedUrl);
    const [trackedSession, setTrackedSession] = useState(playbackSessionKey);
    const reportedUnavailableRef = useRef(false);

    // A new URL is always a new iframe mount, whatever the reason (a
    // genuine episode change or an automatic failover hop to the next
    // provider) — its own load state and reload counter start fresh either
    // way.
    if (embedUrl !== trackedUrl) {
        setTrackedUrl(embedUrl);
        setFrameLoaded(false);
        setReloadToken(0);
    }

    // The play gate only re-arms for a genuinely new playback target.
    // Automatic provider failover changes `embedUrl` without changing
    // `playbackSessionKey`, so `started` — and the mounted surface below —
    // carries straight over to the next candidate with no extra click.
    // If autoPlay is enabled (e.g. auto advance to next episode), `started`
    // remains true so playback begins immediately without user interaction.
    if (playbackSessionKey !== trackedSession) {
        setTrackedSession(playbackSessionKey);
        setQuietAutoAdvance(autoAdvance);
        if (!autoPlay) {
            setStarted(false);
        }
    }

    const [prevAutoPlay, setPrevAutoPlay] = useState(autoPlay);
    if (autoPlay !== prevAutoPlay) {
        setPrevAutoPlay(autoPlay);
        if (autoPlay && !started) {
            setStarted(true);
        }
    }

    // Refs can't be written during render (the block above is the
    // established exception for *state*) — this mirrors that reset for the
    // one piece of non-state data, just deferred into an effect.
    useEffect(() => {
        reportedUnavailableRef.current = false;
        restoredFullscreenRef.current = false;
    }, [embedUrl, playbackSessionKey]);

    const reportSourceUnavailable = useCallback(() => {
        if (reportedUnavailableRef.current) return;
        reportedUnavailableRef.current = true;
        onSourceUnavailable?.();
    }, [onSourceUnavailable]);

    // A blocked/never-arriving iframe never throws — it just sits there.
    // If playback has started but the surface hasn't finished loading within
    // a generous window, treat that the same as an outright load failure
    // (see PlaybackSurface's `onError`, wired below) rather than waiting
    // indefinitely for a provider that was never going to come up.
    useEffect(() => {
        if (!started || sourceKind !== "iframe" || frameLoaded) return;

        const timer = window.setTimeout(() => {
            reportSourceUnavailable();
        }, 14000);

        return () => window.clearTimeout(timer);
    }, [started, sourceKind, frameLoaded, reloadToken, reportSourceUnavailable]);

    // Mirrors `frameLoaded` into a ref so the async network probe below
    // (whose `.catch` runs outside React's render cycle) can check the
    // latest value without becoming a dependency that would restart it.
    const frameLoadedRef = useRef(false);
    useEffect(() => {
        frameLoadedRef.current = frameLoaded;
    }, [frameLoaded]);

    // Neither `onError` above nor the timeout above catches an outright
    // network failure (DNS failure, connection refused, request blocked) —
    // a cross-origin iframe's `onLoad` fires even when the browser lands on
    // its OWN internal network-error page instead of the provider's real
    // one, so `frameLoaded` becomes `true` and the timeout's guard bails
    // immediately. A `HEAD` request to the exact same URL, issued in
    // parallel with `no-cors` (so nothing about the response — status,
    // headers, body — is ever read; only whether the network layer itself
    // succeeded), reliably rejects for that same class of failure. Guarded
    // by `frameLoadedRef` so a slow/duplicate-request quirk on an otherwise
    // genuinely succeeding provider can never override a real success
    // `onLoad` already reported.
    useEffect(() => {
        if (!started || sourceKind !== "iframe" || !embedUrl) return;

        const controller = new AbortController();
        let retryTimer: number | undefined;

        fetch(embedUrl, {
            method: "HEAD",
            mode: "no-cors",
            cache: "no-store",
            signal: controller.signal,
        }).catch((err) => {
            if (err instanceof DOMException && err.name === "AbortError") {
                return;
            }
            if (frameLoadedRef.current) return;
            // Allow a short grace window so a rejected HEAD probe or slow mobile
            // connection doesn't prematurely drop a provider whose iframe is still booting.
            retryTimer = window.setTimeout(() => {
                if (!frameLoadedRef.current) {
                    reportSourceUnavailable();
                }
            }, 3500);
        });

        return () => {
            controller.abort();
            if (retryTimer !== undefined) {
                window.clearTimeout(retryTimer);
            }
        };
    }, [started, sourceKind, embedUrl, reloadToken, reportSourceUnavailable]);

    useEffect(() => {
        const handleChange = () => {
            const doc = document as Document & {
                webkitFullscreenElement?: Element;
                mozFullScreenElement?: Element;
                msFullscreenElement?: Element;
            };
            const fsEl =
                doc.fullscreenElement ||
                doc.webkitFullscreenElement ||
                doc.mozFullScreenElement ||
                doc.msFullscreenElement;

            const isFs = Boolean(
                fsEl &&
                (fsEl === containerRef.current ||
                    Boolean(containerRef.current?.contains(fsEl)))
            );
            setIsFullscreen(isFs);

            // If a child (e.g. MegaPlay's iframe) requested fullscreen,
            // promote containerRef.current to be the fullscreen element.
            // With containerRef.current as the fullscreen root, subsequent
            // episode switches and iframe source swaps never drop fullscreen.
            if (fsEl && fsEl !== containerRef.current && containerRef.current?.contains(fsEl)) {
                const el = containerRef.current as HTMLDivElement & {
                    webkitRequestFullscreen?: () => Promise<void>;
                    mozRequestFullScreen?: () => Promise<void>;
                    msRequestFullscreen?: () => Promise<void>;
                };
                if (typeof el.requestFullscreen === "function") {
                    el.requestFullscreen().catch(() => {});
                } else if (typeof el.webkitRequestFullscreen === "function") {
                    try {
                        el.webkitRequestFullscreen();
                    } catch {
                        /* ignore */
                    }
                }
            }
        };

        handleChange();

        document.addEventListener("fullscreenchange", handleChange);
        document.addEventListener("webkitfullscreenchange", handleChange);
        document.addEventListener("mozfullscreenchange", handleChange);
        document.addEventListener("MSFullscreenChange", handleChange);

        return () => {
            document.removeEventListener("fullscreenchange", handleChange);
            document.removeEventListener("webkitfullscreenchange", handleChange);
            document.removeEventListener("mozfullscreenchange", handleChange);
            document.removeEventListener("MSFullscreenChange", handleChange);
        };
    }, []);

    useEffect(() => {
        if (restoreFullscreen && !restoredFullscreenRef.current) {
            const element = containerRef.current as (HTMLDivElement & {
                webkitRequestFullscreen?: () => Promise<void>;
                mozRequestFullScreen?: () => Promise<void>;
                msRequestFullscreen?: () => Promise<void>;
            }) | null;
            if (!element) return;

            const doc = document as Document & {
                webkitFullscreenElement?: Element;
                mozFullScreenElement?: Element;
                msFullscreenElement?: Element;
            };
            const currentFs =
                doc.fullscreenElement ||
                doc.webkitFullscreenElement ||
                doc.mozFullScreenElement ||
                doc.msFullscreenElement;

            if (currentFs) {
                restoredFullscreenRef.current = true;
                onFullscreenRestored?.();
                return;
            }

            if (typeof element.requestFullscreen === "function") {
                element
                    .requestFullscreen()
                    .then(() => {
                        restoredFullscreenRef.current = true;
                        onFullscreenRestored?.();
                    })
                    .catch(() => {
                        // User activation may be required across cold route changes; degrade gracefully
                        restoredFullscreenRef.current = true;
                        onFullscreenRestored?.();
                    });
            } else if (typeof element.webkitRequestFullscreen === "function") {
                try {
                    element.webkitRequestFullscreen();
                    restoredFullscreenRef.current = true;
                    onFullscreenRestored?.();
                } catch {
                    restoredFullscreenRef.current = true;
                    onFullscreenRestored?.();
                }
            } else {
                restoredFullscreenRef.current = true;
                onFullscreenRestored?.();
            }
        }
    }, [restoreFullscreen, started, frameLoaded, onFullscreenRestored]);

    const requestFullscreen = useCallback((requestOn: boolean) => {
        const element = containerRef.current as (HTMLDivElement & {
            webkitRequestFullscreen?: () => Promise<void>;
            mozRequestFullScreen?: () => Promise<void>;
            msRequestFullscreen?: () => Promise<void>;
        }) | null;
        if (!element) return;

        const doc = document as Document & {
            webkitFullscreenElement?: Element;
            mozFullScreenElement?: Element;
            msFullscreenElement?: Element;
            webkitExitFullscreen?: () => Promise<void>;
            mozCancelFullScreen?: () => Promise<void>;
            msExitFullscreen?: () => Promise<void>;
        };

        const currentFs =
            doc.fullscreenElement ||
            doc.webkitFullscreenElement ||
            doc.mozFullScreenElement ||
            doc.msFullscreenElement;

        if (requestOn) {
            if (currentFs !== element) {
                if (typeof element.requestFullscreen === "function") {
                    element.requestFullscreen().catch(() => {
                        /* ignore */
                    });
                } else if (typeof element.webkitRequestFullscreen === "function") {
                    try {
                        element.webkitRequestFullscreen();
                    } catch {
                        /* ignore */
                    }
                }
            }
        } else {
            if (currentFs) {
                if (typeof doc.exitFullscreen === "function") {
                    doc.exitFullscreen().catch(() => {
                        /* ignore */
                    });
                } else if (typeof doc.webkitExitFullscreen === "function") {
                    try {
                        doc.webkitExitFullscreen();
                    } catch {
                        /* ignore */
                    }
                }
            }
        }
    }, []);

    const toggleFullscreen = useCallback(() => {
        requestFullscreen(!isFullscreen);
    }, [isFullscreen, requestFullscreen]);

    const reloadSurface = useCallback(() => {
        setFrameLoaded(false);
        setReloadToken((token) => token + 1);
        reportedUnavailableRef.current = false;
    }, []);

    const handleStartPlayback = useCallback(() => {
        setStarted(true);
        onStartPlayback?.();
    }, [onStartPlayback]);

    const wakeFromQuietAutoAdvance = useCallback(() => {
        setQuietAutoAdvance(false);
    }, []);

    useEffect(() => {
        if (!quietAutoAdvance) return;

        const handleGlobalKeyDown = () => {
            setQuietAutoAdvance(false);
        };
        const handleWindowBlur = () => {
            if (document.activeElement?.tagName === "IFRAME") {
                setQuietAutoAdvance(false);
            }
        };

        document.addEventListener("keydown", handleGlobalKeyDown);
        window.addEventListener("blur", handleWindowBlur);
        return () => {
            document.removeEventListener("keydown", handleGlobalKeyDown);
            window.removeEventListener("blur", handleWindowBlur);
        };
    }, [quietAutoAdvance]);

    const hideAutoAdvanceUi = quietAutoAdvance && started && !error;

    const shellClassName = isFullscreen
        ? `group relative w-full h-screen overflow-hidden bg-black ${hideAutoAdvanceUi ? "cursor-none" : ""}`
        : `group relative w-full aspect-video overflow-hidden rounded-xl border border-white/10 bg-black ${hideAutoAdvanceUi ? "cursor-none" : ""}`;

    const iconButton =
        "flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#2e2720] bg-[#171411]/90 text-[#f5f0e8]/85 transition hover:border-[#c29b68] hover:bg-[#1e1a16] hover:text-[#f5f0e8]";

    // --- Upstream states ----------------------------------------------------

    const languageLabel = language === "dub" ? "DUB" : "SUB";

    return (
        <div
            className={shellClassName}
            style={hideAutoAdvanceUi ? { cursor: "none" } : undefined}
            ref={containerRef}
            onMouseMove={(event) => {
                if (!quietAutoAdvance) return;
                if (event.movementX === 0 && event.movementY === 0) return;
                wakeFromQuietAutoAdvance();
            }}
            onPointerDown={quietAutoAdvance ? wakeFromQuietAutoAdvance : undefined}
            onTouchStart={quietAutoAdvance ? wakeFromQuietAutoAdvance : undefined}
            onKeyDown={quietAutoAdvance ? wakeFromQuietAutoAdvance : undefined}
        >
            {/* Playback surface (swappable) - kept mounted so iframe & container never tear down */}
            {started && embedUrl && (
                <PlaybackSurface
                    implementation={sourceKind}
                    url={embedUrl}
                    isHLS={isHLS}
                    iframeSandbox={iframeSandbox}
                    title={title}
                    reloadToken={reloadToken}
                    poster={poster}
                    subtitles={subtitles}
                    isFullscreen={isFullscreen}
                    autoAdvance={hideAutoAdvanceUi}
                    onToggleFullscreen={toggleFullscreen}
                    onRequestFullscreen={requestFullscreen}
                    onReady={() => setFrameLoaded(true)}
                    onError={reportSourceUnavailable}
                    onPreviousEpisode={onPreviousEpisode}
                    onNextEpisode={onNextEpisode}
                    onSelectEpisode={onSelectEpisode}
                    onSelectSeason={onSelectSeason}
                    currentEpisode={currentEpisode}
                    totalEpisodes={totalEpisodes}
                    hasNextEpisode={hasNextEpisode}
                    nextEpisode={nextEpisode}
                    animeId={animeId}
                    seasons={seasons}
                    idMal={idMal}
                    tmdbId={tmdbId}
                    resumeTime={resumeTime}
                    autoSkip={autoSkip}
                    autoSkipIntro={autoSkipIntro}
                    autoSkipOutro={autoSkipOutro}
                    autoSkipPrefsLoaded={autoSkipPrefsLoaded}
                    onPlaybackReady={onPlaybackReady}
                    onPlaybackTimeUpdate={onPlaybackTimeUpdate}
                    onPlaybackPause={onPlaybackPause}
                    onPlaybackEnded={onPlaybackEnded}
                    onPlaybackError={wakeFromQuietAutoAdvance}
                />
            )}

            {/* Upstream loading veil */}
            {loading && (
                hideAutoAdvanceUi ? (
                    <div className="absolute inset-0 z-20 bg-black" aria-hidden="true" />
                ) : (
                    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black">
                        <AnimeVerseLoader
                            variant="player"
                            title={title ? `LOADING ${title}` : "PREPARING STREAM"}
                            subtitle="Resolving stream provider and manifest..."
                            badge="ANIMEVERSE // PLAYBACK ENGINE"
                        />
                    </div>
                )
            )}

            {/* Upstream error state */}
            {!loading && error && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-neutral-950 px-6 text-center">
                    <p className="text-sm font-medium text-red-400">
                        {error}
                    </p>
                    <p className="max-w-sm font-mono text-[11px] leading-relaxed text-white/40">
                        This provider may not have this episode.
                    </p>
                </div>
            )}

            {/* No source available state */}
            {!loading && !error && !embedUrl && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-neutral-950 px-6 text-center">
                    <p className="text-sm text-white/60">
                        No playable source available
                    </p>
                    <p className="font-mono text-[11px] text-white/35">
                        This provider could not resolve this episode.
                    </p>
                </div>
            )}

            {/* Buffering veil while the surface boots */}
            {started && !loading && !frameLoaded && (
                hideAutoAdvanceUi ? (
                    <div className="pointer-events-none absolute inset-0 z-20 bg-black" aria-hidden="true" />
                ) : (
                    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#0f0d0b]">
                        <AnimeVerseLoader
                            variant="player"
                            title="INITIALIZING STREAM"
                            subtitle="Connecting to secure playback embed..."
                            badge="ANIMEVERSE // PLAYBACK"
                        />
                    </div>
                )
            )}

            {!started && (
                <div className="absolute inset-0">
                    <button
                        type="button"
                        onClick={handleStartPlayback}
                        className="absolute inset-0 flex cursor-pointer items-center justify-center"
                        aria-label={title ? `Play ${title}` : "Play episode"}
                    >
                        {poster ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                                src={poster}
                                alt=""
                                className="absolute inset-0 h-full w-full object-cover"
                            />
                        ) : (
                            <div className="absolute inset-0 bg-gradient-to-br from-neutral-800 via-neutral-900 to-black" />
                        )}

                        <div className="absolute inset-0 bg-black/40 transition group-hover:bg-black/30" />
                    </button>

                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-4 md:gap-6">
                        {onPreviousEpisode && (
                            <button
                                type="button"
                                onClick={(event) => {
                                    event.stopPropagation();
                                    onPreviousEpisode();
                                }}
                                aria-label="Previous episode"
                                className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#2e2720] bg-[#171411]/90 text-[#f5f0e8]/85 transition hover:border-[#c29b68] hover:bg-[#1e1a16] hover:text-[#f5f0e8] md:h-12 md:w-12"
                            >
                                <PrevEpisodeIcon className="h-4 w-4 md:h-5 md:w-5" />
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={handleStartPlayback}
                            aria-label={title ? `Play ${title}` : "Play episode"}
                            className="pointer-events-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#c29b68] bg-[#c29b68] text-[#0f0d0b] shadow-xl transition hover:scale-105 hover:bg-[#d4a373] md:h-20 md:w-20"
                        >
                            <PlayIcon className="ml-0.5 h-7 w-7 md:h-8 md:w-8" />
                        </button>

                        {onNextEpisode && (
                            <button
                                type="button"
                                onClick={(event) => {
                                    event.stopPropagation();
                                    onNextEpisode();
                                }}
                                aria-label="Next episode"
                                className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#2e2720] bg-[#171411]/90 text-[#f5f0e8]/85 transition hover:border-[#c29b68] hover:bg-[#1e1a16] hover:text-[#f5f0e8] md:h-12 md:w-12"
                            >
                                <NextEpisodeIcon className="h-4 w-4 md:h-5 md:w-5" />
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* Language badge */}
            <div
                className={`pointer-events-none absolute left-3 top-3 rounded-md border border-[#2e2720] bg-[#171411]/90 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#f5f0e8] transition-opacity duration-200 ${
                    hideAutoAdvanceUi ? "opacity-0" : "opacity-100"
                }`}
            >
                {languageLabel}
            </div>

            {/* Real, parent-side actions only (fullscreen overlay actions when iframe or direct) */}
            <div
                className={`absolute right-3 top-3 flex items-center gap-1.5 transition z-30 ${
                    hideAutoAdvanceUi
                        ? "pointer-events-none opacity-0"
                        : started
                            ? sourceKind === "iframe"
                                ? isFullscreen
                                    ? "opacity-40 hover:opacity-100 focus-within:opacity-100"
                                    : "opacity-0 hover:opacity-100 focus-within:opacity-100 sm:group-hover:opacity-100"
                                : "pointer-events-none opacity-0"
                            : "opacity-100"
                }`}
            >
                {started && sourceKind === "iframe" && onPreviousEpisode && isFullscreen && (
                    <button
                        type="button"
                        onClick={onPreviousEpisode}
                        aria-label="Previous episode"
                        title="Previous episode"
                        className={iconButton}
                    >
                        <PrevEpisodeIcon className="h-4 w-4" />
                    </button>
                )}

                {started && sourceKind === "iframe" && onNextEpisode && isFullscreen && (
                    <button
                        type="button"
                        onClick={onNextEpisode}
                        aria-label="Next episode"
                        title="Next episode"
                        className={iconButton}
                    >
                        <NextEpisodeIcon className="h-4 w-4" />
                    </button>
                )}

                {started && sourceKind === "iframe" && (
                    <button
                        type="button"
                        onClick={reloadSurface}
                        aria-label="Reload player"
                        title="Reload player"
                        className={iconButton}
                    >
                        <ReloadIcon className="h-4 w-4" />
                    </button>
                )}

                <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label={
                        isFullscreen
                            ? "Exit fullscreen"
                            : "Enter fullscreen"
                    }
                    title={
                        isFullscreen
                            ? "Exit fullscreen"
                            : "Enter fullscreen"
                    }
                    className={iconButton}
                >
                    {isFullscreen ? (
                        <CollapseIcon className="h-4 w-4" />
                    ) : (
                        <ExpandIcon className="h-4 w-4" />
                    )}
                </button>
            </div>
        </div>
    );
}
