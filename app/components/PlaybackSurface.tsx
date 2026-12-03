"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef } from "react";
import type { VideoSourceKind } from "../lib/providers/types";
import type { VideoSubtitle } from "../lib/providers/types";
import type { WatchSeason } from "../data/anime";
import {
    getHighestQualityPreference,
    getAutoSkipPreference,
} from "../lib/playbackPreferences";

// Every currently-registered provider (MegaPlay/VidRift) is
// `kind: "iframe"` — the "direct" branch below (AnimeVerseVideoPlayer, and
// the ~150KB+ hls.js it imports for HLS playback) is kept only as an
// architectural seam for a future direct-media provider. Loading it eagerly
// would put that whole bundle on every watch-page load for a code path that
// never actually runs today; a dynamic import defers it to only if/when a
// "direct" source is ever rendered.
const AnimeVerseVideoPlayer = dynamic(
    () => import("./AnimeVerseVideoPlayer"),
    { ssr: false }
);

/**
 * PlaybackSurface — the swappable playback layer that lives inside VideoPlayer.
 *
 * This is the seam that lets us replace the playback implementation later
 * WITHOUT touching the watch page, EpisodeRail, episode navigation, the host
 * controls, the comments block or the page layout. Those only ever talk to
 * <VideoPlayer>; <VideoPlayer> only ever talks to <PlaybackSurface>.
 *
 * Today the "iframe" implementation covers cross-origin embeds (MegaPlay,
 * VidRift). Because it is cross-origin we cannot read or drive its playback,
 * so VideoPlayer renders no controls layer over it (the embed draws its own).
 *
 * The direct implementation is AnimeVerseVideoPlayer, kept separate from
 * the iframe branch so cross-origin embed behavior remains unchanged.
 * The public shape below is intentionally small so that change stays local.
 */

export type PlaybackImplementation = VideoSourceKind;

/**
 * Default iframe `sandbox` value used by every "iframe" source unless a
 * source explicitly overrides it. This is VidHawk's long-standing value —
 * left untouched.
 */
const DEFAULT_IFRAME_SANDBOX =
    "allow-scripts allow-same-origin allow-forms allow-presentation";

/**
 * Recognises a provider-sent `postMessage` that means "this embed cannot
 * play" — confirmed live against VidHawk, which posts messages shaped like:
 *
 *   { type: "PLAYER_EVENT", data: { event: "error", code: "EMBED_BLOCKED", available: false, ... } }
 *   { type: "vidhawk-error", code: "EMBED_BLOCKED", available: false, ... }
 *   { type: "STREAM_UNAVAILABLE", code: "EMBED_BLOCKED", available: false, ... }
 *
 * (its own domain-allowlist rejecting the embedding origin — e.g. a
 * `*.vercel.app` deployment host it hasn't approved — confirmed via the
 * provider's own `/api/stream/race` call returning 403 for that origin,
 * with no AnimeVerse-side header/attribute difference from a working
 * request). This is exactly the kind of provider-exposed failure signal
 * Phase 9 asks for: legitimate, not a same-origin-policy workaround — the
 * cross-origin page is voluntarily telling its embedder it failed, the
 * same way it voluntarily reports playback progress on success (checked
 * live too: `{ type: "PLAYER_EVENT", data: { event: "progress"|"time", ... } }`).
 * `available === false` is present on every failure shape above, so it's
 * the one check relied on rather than the specific wrapper `type` or the
 * literal `EMBED_BLOCKED` code, which could vary by failure reason. Nested
 * one level (`data.data`) to also catch the `PLAYER_EVENT` wrapper.
 */
function isProviderUnavailableMessage(payload: unknown): boolean {
    const record = asRecord(payload);
    if (!record) return false;

    return (
        isUnavailableRecord(record) || isUnavailableRecord(asRecord(record.data))
    );
}

function asRecord(value: unknown): Record<string, unknown> | null {
    if (typeof value === "string") {
        try {
            const parsed = JSON.parse(value);
            return parsed != null && typeof parsed === "object"
                ? (parsed as Record<string, unknown>)
                : null;
        } catch {
            return null;
        }
    }
    return value != null && typeof value === "object"
        ? (value as Record<string, unknown>)
        : null;
}

function isUnavailableRecord(record: Record<string, unknown> | null): boolean {
    if (!record) return false;
    return record.available === false || record.event === "error";
}

interface VidRiftQualityOption {
    value: string;
    label: string;
}

/**
 * Chooses the best playback quality from VidRift's available quality list:
 * 1. Prefers 1080p if available.
 * 2. If 1080p is unavailable, picks the highest available resolution (e.g. 720p, 480p).
 * 3. Returns null if only Auto is available or the list is empty.
 */
function selectBestQuality(qualities: unknown[]): VidRiftQualityOption | null {
    const valid: VidRiftQualityOption[] = [];
    for (const item of qualities) {
        if (!item || typeof item !== "object") continue;
        const record = item as Record<string, unknown>;
        const value =
            typeof record.value === "string"
                ? record.value
                : String(record.value ?? "");
        const label = typeof record.label === "string" ? record.label : "";
        if (!value || !label || value === "auto" || label.toLowerCase() === "auto") {
            continue;
        }
        valid.push({ value, label });
    }

    if (valid.length === 0) return null;

    // 1. Prefer 1080p if available
    const option1080 = valid.find(
        (q) => q.label.toLowerCase() === "1080p" || q.label.includes("1080")
    );
    if (option1080) return option1080;

    // 2. Otherwise pick the highest available resolution
    const parseHeight = (label: string): number => {
        const match = label.match(/(\d+)/);
        return match ? parseInt(match[1], 10) : 0;
    };

    return [...valid].sort((a, b) => parseHeight(b.label) - parseHeight(a.label))[0] ?? null;
}

export type PlaybackSurfaceProps = {
    /** Which playback implementation to render. */
    implementation?: PlaybackImplementation;

    /** Playback URL. For "iframe" this is the cross-origin embed URL. */
    url: string;
    isHLS?: boolean;

    /**
     * Per-source iframe `sandbox` override. `undefined` (the default) keeps
     * `DEFAULT_IFRAME_SANDBOX`; `null` omits the `sandbox` attribute entirely
     * for embeds that refuse to run under any sandbox at all (e.g. MegaPlay, VidRift).
     */
    iframeSandbox?: string | null;

    /** Accessible title for the surface. */
    title?: string;

    /**
     * Change this value to force the surface to fully re-mount (used by the
     * "reload" affordance and when the episode/source changes).
     */
    reloadToken?: number;

    /** Fired once the surface has finished its initial load. */
    onReady?: () => void;

    /**
     * Fired if the "iframe" implementation's native load fails outright
     * (e.g. DNS/connection failure). This is a same-origin-safe signal on
     * the `<iframe>` element itself — it says nothing about whether the
     * cross-origin page inside it actually has the episode, only that the
     * navigation itself never completed.
     */
    onError?: () => void;

    /** Poster used by the direct AnimeVerse-owned player. */
    poster?: string | null;

    /** Subtitle tracks supplied by a direct-media resolver. */
    subtitles?: VideoSubtitle[];

    /** Fullscreen state/action owned by the outer player shell. */
    isFullscreen?: boolean;
    autoAdvance?: boolean;
    onToggleFullscreen?: () => void;
    onRequestFullscreen?: (requestOn: boolean) => void;

    /** Episode navigation actions for the direct player controls or provider-synchronized episode changes. */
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
    onPlaybackReady?: (duration: number) => void;
    onPlaybackTimeUpdate?: (currentTime: number, duration: number) => void;
    onPlaybackPause?: (currentTime: number, duration: number) => void;
    onPlaybackEnded?: () => void;
    onPlaybackError?: () => void;
};

export default function PlaybackSurface({
    implementation = "iframe",
    url,
    isHLS = false,
    iframeSandbox,
    title,
    reloadToken = 0,
    onReady,
    onError,
    poster,
    subtitles,
    isFullscreen,
    autoAdvance = false,
    onToggleFullscreen,
    onRequestFullscreen,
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
    onPlaybackReady,
    onPlaybackTimeUpdate,
    onPlaybackPause,
    onPlaybackEnded,
    onPlaybackError,
}: PlaybackSurfaceProps) {
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const onErrorRef = useRef(onError);
    const onPlaybackReadyRef = useRef(onPlaybackReady);
    const onPlaybackTimeUpdateRef = useRef(onPlaybackTimeUpdate);
    const onPlaybackPauseRef = useRef(onPlaybackPause);
    const onPlaybackEndedRef = useRef(onPlaybackEnded);
    const hasEndedRef = useRef(false);
    const onRequestFullscreenRef = useRef(onRequestFullscreen);
    const onToggleFullscreenRef = useRef(onToggleFullscreen);
    const isFullscreenRef = useRef(isFullscreen);
    const onNextEpisodeRef = useRef(onNextEpisode);
    const onPreviousEpisodeRef = useRef(onPreviousEpisode);
    const onSelectEpisodeRef = useRef(onSelectEpisode);
    const onSelectSeasonRef = useRef(onSelectSeason);
    const currentEpisodeRef = useRef(currentEpisode);
    const totalEpisodesRef = useRef(totalEpisodes);
    const hasNextEpisodeRef = useRef(hasNextEpisode);
    const nextEpisodeRef = useRef(nextEpisode);
    const animeIdRef = useRef(animeId);
    const seasonsRef = useRef(seasons);
    const idMalRef = useRef(idMal);
    const tmdbIdRef = useRef(tmdbId);
    const tmdbOffsetRef = useRef<number | null>(null);
    const initialQualityAppliedRef = useRef(false);
    const hasResumedRef = useRef(false);
    const lastSentMegaPlayAutoSkipRef = useRef<string | null>(null);
    const megaPlayReadyAppliedRef = useRef(false);

    useEffect(() => {
        initialQualityAppliedRef.current = false;
        hasResumedRef.current = false;
        tmdbOffsetRef.current = null;
        lastSentMegaPlayAutoSkipRef.current = null;
        megaPlayReadyAppliedRef.current = false;
        hasEndedRef.current = false;
    }, [url, reloadToken]);

    const effectiveAutoSkip =
        autoSkip ?? autoSkipIntro ?? autoSkipOutro ?? getAutoSkipPreference();
    const effectiveAutoSkipIntro = effectiveAutoSkip;
    const effectiveAutoSkipOutro = effectiveAutoSkip;

    const sendMegaPlayAutoSkip = useCallback(
        (skipIntro: boolean, skipOutro: boolean, force = false) => {
            const win = iframeRef.current?.contentWindow;
            if (!win || !url.includes("megaplay") || autoSkipPrefsLoaded === false) return;

            const fingerprint = `${skipIntro}:${skipOutro}`;
            if (!force && lastSentMegaPlayAutoSkipRef.current === fingerprint) {
                return;
            }

            try {
                const targetOrigin = "https://megaplay.buzz";
                const auto = Boolean(skipIntro || skipOutro);
                const payload: Record<string, unknown> = {
                    cmd: "SKP_DATA",
                    auto,
                };

                if (skipIntro && !skipOutro) {
                    payload.value = { outro: [9999999, 10000000] };
                } else if (!skipIntro && skipOutro) {
                    payload.value = { intro: [9999999, 10000000] };
                }

                win.postMessage(payload, targetOrigin);
                lastSentMegaPlayAutoSkipRef.current = fingerprint;
            } catch {
                // Ignore cross-origin error
            }
        },
        [url, autoSkipPrefsLoaded]
    );

    // MegaPlay auto-skip synchronization
    useEffect(() => {
        if (
            implementation !== "iframe" ||
            !url.includes("megaplay") ||
            autoSkipPrefsLoaded === false
        ) {
            return;
        }
        sendMegaPlayAutoSkip(effectiveAutoSkipIntro, effectiveAutoSkipOutro);
    }, [
        implementation,
        url,
        reloadToken,
        autoSkipPrefsLoaded,
        effectiveAutoSkipIntro,
        effectiveAutoSkipOutro,
        sendMegaPlayAutoSkip,
    ]);

    const performResume = useCallback((targetTime: number) => {
        if (!targetTime || targetTime <= 0 || hasResumedRef.current) return;
        const win = iframeRef.current?.contentWindow;
        if (!win) return;

        try {
            // VidRift: official documented resume postMessage
            if (url.includes("vidrift.net")) {
                win.postMessage(
                    { type: "vidrift:resume", currentTime: targetTime },
                    "https://embed.vidrift.net"
                );
            }

            // MegaPlay: handle-bridge SEEK command and seek event
            if (url.includes("megaplay")) {
                win.postMessage(
                    { cmd: "SEEK", value: targetTime },
                    "https://megaplay.buzz"
                );
                win.postMessage(
                    { event: "seek", time: targetTime },
                    "https://megaplay.buzz"
                );
            }

            hasResumedRef.current = true;
        } catch {
            // Ignore cross-origin error
        }
    }, [url]);

    // Attempt resume when resumeTime resolves from storage
    useEffect(() => {
        if (resumeTime && resumeTime > 0) {
            performResume(resumeTime);
        }
    }, [resumeTime, performResume]);

    // MegaPlay periodic position polling via handle-bridge
    useEffect(() => {
        if (implementation !== "iframe" || !url.includes("megaplay")) return;

        const interval = setInterval(() => {
            if (iframeRef.current?.contentWindow) {
                try {
                    iframeRef.current.contentWindow.postMessage(
                        { cmd: "GET_TIME" },
                        "https://megaplay.buzz"
                    );
                } catch {
                    // Ignore cross-origin error
                }
            }
        }, 8000);

        return () => clearInterval(interval);
    }, [implementation, url, reloadToken]);

    // VidRift periodic position polling via get-state (ensures continuous progress sync)
    useEffect(() => {
        if (implementation !== "iframe" || !url.includes("vidrift.net")) return;

        const pollVidRift = () => {
            const win = iframeRef.current?.contentWindow;
            if (win) {
                try {
                    win.postMessage(
                        { type: "vidrift:get-state" },
                        "https://embed.vidrift.net"
                    );
                } catch {
                    // Ignore cross-origin error
                }
            }
        };

        pollVidRift();
        const interval = setInterval(pollVidRift, 6000);
        return () => clearInterval(interval);
    }, [implementation, url, reloadToken]);

    useEffect(() => {
        onErrorRef.current = onError;
        onPlaybackReadyRef.current = onPlaybackReady;
        onPlaybackTimeUpdateRef.current = onPlaybackTimeUpdate;
        onPlaybackPauseRef.current = onPlaybackPause;
        onPlaybackEndedRef.current = onPlaybackEnded;
        onRequestFullscreenRef.current = onRequestFullscreen;
        onToggleFullscreenRef.current = onToggleFullscreen;
        isFullscreenRef.current = isFullscreen;
        onNextEpisodeRef.current = onNextEpisode;
        onPreviousEpisodeRef.current = onPreviousEpisode;
        onSelectEpisodeRef.current = onSelectEpisode;
        onSelectSeasonRef.current = onSelectSeason;
        currentEpisodeRef.current = currentEpisode;
        totalEpisodesRef.current = totalEpisodes;
        hasNextEpisodeRef.current = hasNextEpisode;
        nextEpisodeRef.current = nextEpisode;
        animeIdRef.current = animeId;
        seasonsRef.current = seasons;
        idMalRef.current = idMal;
        tmdbIdRef.current = tmdbId;
    }, [
        onError,
        onPlaybackReady,
        onPlaybackTimeUpdate,
        onPlaybackPause,
        onPlaybackEnded,
        onRequestFullscreen,
        onToggleFullscreen,
        isFullscreen,
        onNextEpisode,
        onPreviousEpisode,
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
    ]);

    // Send vidrift:fullscreen-state back to VidRift when fullscreen state changes
    useEffect(() => {
        if (implementation !== "iframe" || !url.includes("vidrift.net")) return;
        const win = iframeRef.current?.contentWindow;
        if (!win) return;

        try {
            win.postMessage(
                {
                    type: "vidrift:fullscreen-state",
                    on: Boolean(isFullscreen),
                },
                "https://embed.vidrift.net"
            );
        } catch {
            // Ignore cross-origin error
        }
    }, [implementation, url, isFullscreen]);

    // Send megaFullscreenState back to MegaPlay when fullscreen state changes
    useEffect(() => {
        if (implementation !== "iframe" || !url.includes("megaplay")) return;
        const win = iframeRef.current?.contentWindow;
        if (!win) return;

        try {
            win.postMessage(
                {
                    megaFullscreenState: Boolean(isFullscreen),
                },
                "https://megaplay.buzz"
            );
        } catch {
            // Ignore cross-origin error
        }
    }, [implementation, url, isFullscreen]);

    // Announce nextup-info to VidRift so VidRift reveals its built-in Next Episode button
    // and delegates episode transitions via vidrift:nextup-play
    useEffect(() => {
        if (implementation !== "iframe" || !url.includes("vidrift.net")) return;
        const win = iframeRef.current?.contentWindow;
        if (!win) return;

        const nextInfo = hasNextEpisode && nextEpisode
            ? { episode: nextEpisode }
            : null;

        try {
            win.postMessage(
                {
                    type: "vidrift:nextup-info",
                    next: nextInfo,
                },
                "https://embed.vidrift.net"
            );
        } catch {
            // Ignore cross-origin error
        }
    }, [implementation, url, hasNextEpisode, nextEpisode]);

    // Handle provider-sent messages:
    // 1. Error signals (e.g. EMBED_BLOCKED) -> trigger onError
    // 2. Playback progress events (time, progress, pause, ready) -> forward to callbacks
    // 3. VidRift state messages -> auto-select highest quality (prefer 1080p) on initial load
    useEffect(() => {
        if (implementation !== "iframe") return;

        const handleMessage = (event: MessageEvent) => {
            if (event.source !== iframeRef.current?.contentWindow) return;

            // Security: Enforce exact origin validation for all provider messages
            const isVidRiftOrigin = event.origin === "https://embed.vidrift.net";
            const isMegaPlayOrigin = event.origin === "https://megaplay.buzz";

            if (!isVidRiftOrigin && !isMegaPlayOrigin) {
                return;
            }

            // Provider isolation: incoming message must match active provider origin
            if (url.includes("vidrift.net") && !isVidRiftOrigin) {
                return;
            }
            if (url.includes("megaplay") && !isMegaPlayOrigin) {
                return;
            }

            if (isProviderUnavailableMessage(event.data)) {
                onErrorRef.current?.();
                return;
            }

            const record = asRecord(event.data);
            if (!record) return;

            // MegaPlay Fullscreen delegation (parent-fullscreen-bridge)
            if (isMegaPlayOrigin && record.megaCommand) {
                const cmd = String(record.megaCommand);
                if (cmd === "getFullscreenState") {
                    try {
                        iframeRef.current?.contentWindow?.postMessage(
                            { megaFullscreenState: Boolean(isFullscreenRef.current) },
                            "https://megaplay.buzz"
                        );
                    } catch {
                        // Ignore cross-origin error
                    }
                    return;
                }
                if (cmd === "toggleFullscreen") {
                    onToggleFullscreenRef.current?.();
                    return;
                }
                if (cmd === "setFullscreen") {
                    const requestOn = record.on !== false;
                    onRequestFullscreenRef.current?.(requestOn);
                    return;
                }
            }

            const payload = asRecord(record.data) ?? record;
            const eventType = String(
                payload.event || payload.type || record.type || ""
            ).toLowerCase();

            // Strict allowlist of recognized provider event types
            const ALLOWLISTED_EVENTS = new Set([
                "player_ready",
                "ready",
                "loadedmetadata",
                "time",
                "timeupdate",
                "progress",
                "current_time",
                "pause",
                "ended",
                "complete",
                "pip_state",
                "vidrift:state",
                "vidrift:progress",
                "vidrift:paused",
                "vidrift:unpaused",
                "vidrift:ended",
                "vidrift:fullscreen",
                "vidrift:episode",
                "vidrift:nextup-play",
                "vidrift:ui-visible",
                "vidrift:ui-hidden",
            ]);

            if (!ALLOWLISTED_EVENTS.has(eventType)) {
                return;
            }

            // VidRift-scoped messages must strictly match the trusted VidRift origin
            if (eventType.startsWith("vidrift:") && !isVidRiftOrigin) {
                return;
            }

            // Track TMDB episode offset from VidRift metadata for mapping
            const anilistObj = asRecord(payload.anilist) ?? asRecord(record.anilist);
            if (isVidRiftOrigin && typeof payload.episode === "number") {
                if (typeof anilistObj?.episode === "number" && anilistObj.episode >= 1) {
                    tmdbOffsetRef.current = payload.episode - anilistObj.episode;
                } else if (currentEpisodeRef.current && currentEpisodeRef.current >= 1) {
                    tmdbOffsetRef.current = payload.episode - currentEpisodeRef.current;
                }
            }

            // When player signals it is ready or active, trigger resume if not already applied
            if (
                eventType === "player_ready" ||
                eventType === "ready" ||
                eventType === "vidrift:state"
            ) {
                if (resumeTime && resumeTime > 0 && !hasResumedRef.current) {
                    performResume(resumeTime);
                }
                if (
                    url.includes("megaplay") &&
                    autoSkipPrefsLoaded !== false &&
                    !megaPlayReadyAppliedRef.current
                ) {
                    sendMegaPlayAutoSkip(
                        effectiveAutoSkipIntro,
                        effectiveAutoSkipOutro,
                        true
                    );
                    megaPlayReadyAppliedRef.current = true;
                }
            }

            // VidRift quality auto-selection:
            // When VidRift reports its player state with available qualities,
            // choose 1080p if available, or the highest available resolution.
            // Only apply once per source load so subsequent manual user picks are never overwritten.
            const shouldAutoHighestQuality = getHighestQualityPreference();
            if (
                isVidRiftOrigin &&
                shouldAutoHighestQuality &&
                (record.type === "vidrift:state" || payload.type === "vidrift:state") &&
                !initialQualityAppliedRef.current
            ) {
                const qualities = Array.isArray(payload.qualities)
                    ? payload.qualities
                    : Array.isArray(record.qualities)
                      ? record.qualities
                      : null;

                if (qualities && qualities.length > 0) {
                    const best = selectBestQuality(qualities);
                    if (best && iframeRef.current?.contentWindow) {
                        try {
                            iframeRef.current.contentWindow.postMessage(
                                {
                                    type: "vidrift:quality-preference",
                                    label: best.label,
                                },
                                "https://embed.vidrift.net"
                            );
                            iframeRef.current.contentWindow.postMessage(
                                {
                                    type: "vidrift:mobile-option",
                                    option: "quality",
                                    value: best.value,
                                },
                                "https://embed.vidrift.net"
                            );
                        } catch {
                            // Ignore cross-origin error
                        }
                    }
                    initialQualityAppliedRef.current = true;
                }
            }

            const currentTime =
                typeof payload.currentTime === "number"
                    ? payload.currentTime
                    : typeof payload.time === "number"
                      ? payload.time
                      : typeof payload.seconds === "number"
                        ? payload.seconds
                        : typeof record.currentTime === "number"
                          ? record.currentTime
                          : null;

            const duration =
                typeof payload.duration === "number"
                    ? payload.duration
                    : typeof record.duration === "number"
                      ? record.duration
                      : null;

            // Guard: If we have an active resumeTime (>10s) and haven't resumed yet,
            // ignore early 0s ticks from initial iframe boot so we don't wipe saved progress
            if (
                resumeTime &&
                resumeTime > 10 &&
                !hasResumedRef.current &&
                currentTime !== null &&
                currentTime < 5
            ) {
                return;
            }

            // VidRift Fullscreen delegation (fs=parent):
            // When VidRift posts vidrift:fullscreen, delegate fullscreen to outer container
            if (eventType === "vidrift:fullscreen") {
                if (!isVidRiftOrigin) return;
                const requestOn = payload.on !== false;
                onRequestFullscreenRef.current?.(requestOn);
                return;
            }

            // VidRift episode change events:
            // 1. vidrift:episode: emitted right before VidRift changes episode internally (e.g. from internal episode list)
            // 2. vidrift:nextup-play: emitted when user clicks "Play Next" / Next button or countdown ends
            if (eventType === "vidrift:episode") {
                if (!isVidRiftOrigin) return;

                const anilistData = asRecord(payload.anilist) ?? asRecord(record.anilist);

                // Check show identity if anilist metadata is provided
                if (anilistData) {
                    if (typeof anilistData.id === "number") {
                        const incomingAniId = String(anilistData.id);
                        if (animeIdRef.current && incomingAniId !== animeIdRef.current) {
                            // If it corresponds to another season in the franchise, transition to that season
                            const targetSeason = seasonsRef.current?.find((s) => s.id === incomingAniId);
                            if (targetSeason && onSelectSeasonRef.current) {
                                const ep = typeof anilistData.episode === "number" && anilistData.episode >= 1
                                    ? anilistData.episode
                                    : 1;
                                onSelectSeasonRef.current(targetSeason.id, ep);
                                return;
                            }
                            return; // Foreign show - reject
                        }
                    } else if (
                        typeof anilistData.mal === "number" &&
                        idMalRef.current &&
                        anilistData.mal !== idMalRef.current
                    ) {
                        return; // Foreign show by MAL ID - reject
                    }
                }

                // Resolve target episode for current season
                let targetEp: number | null = null;

                if (typeof anilistData?.episode === "number" && anilistData.episode >= 1) {
                    targetEp = anilistData.episode;
                } else if (typeof payload.episode === "number") {
                    const rawEp = payload.episode;
                    const maxEp = totalEpisodesRef.current && totalEpisodesRef.current > 0
                        ? totalEpisodesRef.current
                        : 2000;

                    if (tmdbOffsetRef.current !== null) {
                        const mapped = rawEp - tmdbOffsetRef.current;
                        if (mapped >= 1 && mapped <= maxEp) {
                            targetEp = mapped;
                        } else if (rawEp >= 1 && rawEp <= maxEp) {
                            targetEp = rawEp;
                        }
                    } else if (rawEp >= 1 && rawEp <= maxEp) {
                        targetEp = rawEp;
                    }
                }

                if (
                    targetEp !== null &&
                    Number.isInteger(targetEp) &&
                    targetEp >= 1 &&
                    targetEp !== currentEpisodeRef.current
                ) {
                    onSelectEpisodeRef.current?.(targetEp);
                }
                return;
            }

            // Playback completion detection:
            // MegaPlay emits { channel: "megacloud", event: "complete" }
            // VidRift emits { type: "vidrift:ended" } or { type: "vidrift:nextup-play" }
            // Generic/direct player emits "ended"
            const isEnded =
                (isMegaPlayOrigin && (eventType === "complete" || eventType === "ended")) ||
                (isVidRiftOrigin && (eventType === "vidrift:ended" || eventType === "vidrift:nextup-play")) ||
                (!isMegaPlayOrigin && !isVidRiftOrigin && eventType === "ended");

            if (isEnded) {
                if (!hasEndedRef.current) {
                    hasEndedRef.current = true;
                    if (currentTime !== null && duration !== null && duration > 0) {
                        onPlaybackPauseRef.current?.(currentTime, duration);
                    }
                    if (onPlaybackEndedRef.current) {
                        onPlaybackEndedRef.current();
                    } else if (onNextEpisodeRef.current) {
                        onNextEpisodeRef.current();
                    }
                }
                return;
            }

            if (eventType === "ready" || eventType === "loadedmetadata") {
                if (duration !== null && duration > 0) {
                    onPlaybackReadyRef.current?.(duration);
                }
            } else if (
                eventType === "time" ||
                eventType === "timeupdate" ||
                eventType === "progress" ||
                eventType === "current_time" ||
                eventType === "vidrift:state" ||
                eventType === "vidrift:progress"
            ) {
                if (currentTime !== null && duration !== null && duration > 0) {
                    onPlaybackTimeUpdateRef.current?.(currentTime, duration);
                }
            } else if (
                eventType === "pause" ||
                eventType === "ended" ||
                eventType === "vidrift:paused" ||
                eventType === "vidrift:ended" ||
                (eventType === "vidrift:state" && payload.paused === true)
            ) {
                if (currentTime !== null && duration !== null && duration > 0) {
                    onPlaybackPauseRef.current?.(currentTime, duration);
                }
            }
        };

        window.addEventListener("message", handleMessage);
        return () => window.removeEventListener("message", handleMessage);
    }, [
        implementation,
        performResume,
        resumeTime,
        url,
        effectiveAutoSkipIntro,
        effectiveAutoSkipOutro,
        autoSkipPrefsLoaded,
        sendMegaPlayAutoSkip,
    ]);

    if (implementation === "iframe") {
        // `undefined` -> not set by this source -> DEFAULT_IFRAME_SANDBOX.
        // `null` -> explicitly no sandbox attribute at all (MegaPlay, VidRift).
        const sandboxAttr =
            iframeSandbox === null
                ? undefined
                : iframeSandbox ?? DEFAULT_IFRAME_SANDBOX;

        const effectiveUrl =
            resumeTime && resumeTime > 0 && !url.includes("#")
                ? `${url}#t=${Math.floor(resumeTime)}`
                : url;

        const handleIframeLoad = () => {
            onReady?.();
            if (iframeRef.current?.contentWindow) {
                const win = iframeRef.current.contentWindow;
                try {
                    // VidRift initialization
                    if (url.includes("vidrift.net")) {
                        // 1. Announce 1080p quality preference if enabled
                        if (getHighestQualityPreference()) {
                            win.postMessage(
                                {
                                    type: "vidrift:quality-preference",
                                    label: "1080p",
                                },
                                "https://embed.vidrift.net"
                            );
                        }

                        // 2. Announce nextup-info so VidRift reveals its built-in Next Episode button
                        const nextInfo = hasNextEpisode && nextEpisode
                            ? { episode: nextEpisode }
                            : null;
                        win.postMessage(
                            {
                                type: "vidrift:nextup-info",
                                next: nextInfo,
                            },
                            "https://embed.vidrift.net"
                        );

                        // 3. Sync fullscreen state
                        win.postMessage(
                            {
                                type: "vidrift:fullscreen-state",
                                on: Boolean(isFullscreen),
                            },
                            "https://embed.vidrift.net"
                        );

                        // 4. Request initial and continuous player state
                        win.postMessage(
                            { type: "vidrift:get-state" },
                            "https://embed.vidrift.net"
                        );
                    }

                    // MegaPlay initialization: sync fullscreen state with parent bridge
                    if (url.includes("megaplay")) {
                        win.postMessage(
                            {
                                megaFullscreenState: Boolean(isFullscreen),
                            },
                            "https://megaplay.buzz"
                        );
                    }

                    // MegaPlay initialization: configure auto-skip intro/outro
                    if (url.includes("megaplay") && autoSkipPrefsLoaded !== false) {
                        sendMegaPlayAutoSkip(
                            effectiveAutoSkipIntro,
                            effectiveAutoSkipOutro,
                            true
                        );
                    }

                    if (resumeTime && resumeTime > 0) {
                        performResume(resumeTime);
                    }
                } catch {
                    // Ignore cross-origin error
                }
            }
        };

        return (
            <iframe
                ref={iframeRef}
                key={reloadToken}
                src={effectiveUrl}
                title={title ?? "Video player"}
                width="100%"
                height="100%"
                className="absolute inset-0 h-full w-full border-0"
                style={{ border: 0, ...(autoAdvance ? { cursor: "none" } : {}) }}
                allow="autoplay; fullscreen; picture-in-picture; encrypted-media; screen-wake-lock; accelerometer; gyroscope; clipboard-write"
                sandbox={sandboxAttr}
                allowFullScreen
                {...({ playsInline: true, "webkit-playsinline": "true" } as unknown as React.IframeHTMLAttributes<HTMLIFrameElement>)}
                referrerPolicy="origin"
                onLoad={handleIframeLoad}
                onError={onError}
            />
        );
    }

    if (implementation === "direct") {
        return (
            <AnimeVerseVideoPlayer
                src={url}
                isHLS={isHLS}
                poster={poster}
                subtitles={subtitles}
                title={title}
                reloadToken={reloadToken}
                isFullscreen={isFullscreen}
                autoAdvance={autoAdvance}
                onReady={onReady}
                onToggleFullscreen={onToggleFullscreen}
                onPreviousEpisode={onPreviousEpisode}
                onNextEpisode={onNextEpisode}
                resumeTime={resumeTime}
                onPlaybackReady={onPlaybackReady}
                onPlaybackTimeUpdate={onPlaybackTimeUpdate}
                onPlaybackPause={onPlaybackPause}
                onPlaybackEnded={onPlaybackEnded}
                onPlaybackError={onPlaybackError}
            />
        );
    }

    return null;
}
