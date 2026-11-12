"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef } from "react";
import type { VideoSourceKind } from "../lib/providers/types";
import type { VideoSubtitle } from "../lib/providers/types";
import { getHighestQualityPreference } from "../lib/playbackPreferences";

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
    onToggleFullscreen?: () => void;

    /** Episode navigation actions for the direct player controls. */
    onPreviousEpisode?: () => void;
    onNextEpisode?: () => void;
    resumeTime?: number | null;
    onPlaybackReady?: (duration: number) => void;
    onPlaybackTimeUpdate?: (currentTime: number, duration: number) => void;
    onPlaybackPause?: (currentTime: number, duration: number) => void;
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
    onToggleFullscreen,
    onPreviousEpisode,
    onNextEpisode,
    resumeTime,
    onPlaybackReady,
    onPlaybackTimeUpdate,
    onPlaybackPause,
}: PlaybackSurfaceProps) {
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const onErrorRef = useRef(onError);
    const onPlaybackReadyRef = useRef(onPlaybackReady);
    const onPlaybackTimeUpdateRef = useRef(onPlaybackTimeUpdate);
    const onPlaybackPauseRef = useRef(onPlaybackPause);
    const initialQualityAppliedRef = useRef(false);
    const hasResumedRef = useRef(false);

    useEffect(() => {
        initialQualityAppliedRef.current = false;
        hasResumedRef.current = false;
    }, [url, reloadToken]);

    const performResume = useCallback((targetTime: number) => {
        if (!targetTime || targetTime <= 0 || hasResumedRef.current) return;
        const win = iframeRef.current?.contentWindow;
        if (!win) return;

        try {
            // VidRift: official documented resume postMessage
            if (url.includes("vidrift.net")) {
                win.postMessage(
                    { type: "vidrift:resume", currentTime: targetTime },
                    "*"
                );
            }

            // MegaPlay: handle-bridge SEEK command and seek event
            win.postMessage(
                { cmd: "SEEK", value: targetTime },
                "*"
            );
            win.postMessage(
                { event: "seek", time: targetTime },
                "*"
            );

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
                        "*"
                    );
                } catch {
                    // Ignore cross-origin error
                }
            }
        }, 8000);

        return () => clearInterval(interval);
    }, [implementation, url, reloadToken]);

    useEffect(() => {
        onErrorRef.current = onError;
        onPlaybackReadyRef.current = onPlaybackReady;
        onPlaybackTimeUpdateRef.current = onPlaybackTimeUpdate;
        onPlaybackPauseRef.current = onPlaybackPause;
    }, [onError, onPlaybackReady, onPlaybackTimeUpdate, onPlaybackPause]);

    // Handle provider-sent messages:
    // 1. Error signals (e.g. EMBED_BLOCKED) -> trigger onError
    // 2. Playback progress events (time, progress, pause, ready) -> forward to callbacks
    // 3. VidRift state messages -> auto-select highest quality (prefer 1080p) on initial load
    useEffect(() => {
        if (implementation !== "iframe") return;

        const handleMessage = (event: MessageEvent) => {
            if (event.source !== iframeRef.current?.contentWindow) return;

            if (isProviderUnavailableMessage(event.data)) {
                onErrorRef.current?.();
                return;
            }

            const record = asRecord(event.data);
            if (!record) return;

            const payload = asRecord(record.data) ?? record;
            const eventType = String(
                payload.event || payload.type || record.type || ""
            ).toLowerCase();

            // When player signals it is ready or active, trigger resume if not already applied
            if (
                eventType === "player_ready" ||
                eventType === "ready" ||
                eventType === "vidrift:state"
            ) {
                if (resumeTime && resumeTime > 0 && !hasResumedRef.current) {
                    performResume(resumeTime);
                }
            }

            // VidRift quality auto-selection:
            // When VidRift reports its player state with available qualities,
            // choose 1080p if available, or the highest available resolution.
            // Only apply once per source load so subsequent manual user picks are never overwritten.
            const shouldAutoHighestQuality = getHighestQualityPreference();
            if (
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
                                "*"
                            );
                            iframeRef.current.contentWindow.postMessage(
                                {
                                    type: "vidrift:mobile-option",
                                    option: "quality",
                                    value: best.value,
                                },
                                "*"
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
                (eventType === "vidrift:state" && payload.paused === true)
            ) {
                if (currentTime !== null && duration !== null && duration > 0) {
                    onPlaybackPauseRef.current?.(currentTime, duration);
                }
            }
        };

        window.addEventListener("message", handleMessage);
        return () => window.removeEventListener("message", handleMessage);
    }, [implementation, performResume, resumeTime]);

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
                try {
                    // VidRift: announce 1080p quality preference upfront and request state if highest quality enabled
                    if (url.includes("vidrift.net")) {
                        if (getHighestQualityPreference()) {
                            iframeRef.current.contentWindow.postMessage(
                                {
                                    type: "vidrift:quality-preference",
                                    label: "1080p",
                                },
                                "*"
                            );
                        }
                        iframeRef.current.contentWindow.postMessage(
                            { type: "vidrift:get-state" },
                            "*"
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
                style={{ border: 0 }}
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
                onReady={onReady}
                onToggleFullscreen={onToggleFullscreen}
                onPreviousEpisode={onPreviousEpisode}
                onNextEpisode={onNextEpisode}
                resumeTime={resumeTime}
                onPlaybackReady={onPlaybackReady}
                onPlaybackTimeUpdate={onPlaybackTimeUpdate}
                onPlaybackPause={onPlaybackPause}
            />
        );
    }

    return null;
}
