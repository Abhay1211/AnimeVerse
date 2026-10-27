"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import type { VideoSourceKind } from "../lib/providers/types";
import type { VideoSubtitle } from "../lib/providers/types";

// Every currently-registered provider (VidHawk/VidNest/MegaPlay) is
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
 * Today the "iframe" implementation covers cross-origin embeds (VidHawk,
 * VidNest). Because it is cross-origin we cannot read or drive its playback,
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
    return value != null && typeof value === "object"
        ? (value as Record<string, unknown>)
        : null;
}

function isUnavailableRecord(record: Record<string, unknown> | null): boolean {
    if (!record) return false;
    return record.available === false || record.event === "error";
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
     * for embeds that refuse to run under any sandbox at all (e.g. VidNest).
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

    useEffect(() => {
        onErrorRef.current = onError;
        onPlaybackReadyRef.current = onPlaybackReady;
        onPlaybackTimeUpdateRef.current = onPlaybackTimeUpdate;
        onPlaybackPauseRef.current = onPlaybackPause;
    }, [onError, onPlaybackReady, onPlaybackTimeUpdate, onPlaybackPause]);

    // Handle provider-sent messages:
    // 1. Error signals (e.g. EMBED_BLOCKED) -> trigger onError
    // 2. Playback progress events (time, progress, pause, ready) -> forward to callbacks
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

            if (eventType === "ready" || eventType === "loadedmetadata") {
                if (duration !== null && duration > 0) {
                    onPlaybackReadyRef.current?.(duration);
                }
            } else if (
                eventType === "time" ||
                eventType === "timeupdate" ||
                eventType === "progress"
            ) {
                if (currentTime !== null && duration !== null && duration > 0) {
                    onPlaybackTimeUpdateRef.current?.(currentTime, duration);
                }
            } else if (eventType === "pause" || eventType === "ended") {
                if (currentTime !== null && duration !== null && duration > 0) {
                    onPlaybackPauseRef.current?.(currentTime, duration);
                }
            }
        };

        window.addEventListener("message", handleMessage);
        return () => window.removeEventListener("message", handleMessage);
    }, [implementation]);

    if (implementation === "iframe") {
        // `undefined` -> not set by this source -> DEFAULT_IFRAME_SANDBOX (VidHawk).
        // `null` -> explicitly no sandbox attribute at all (VidNest).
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
            if (resumeTime && resumeTime > 0 && iframeRef.current?.contentWindow) {
                try {
                    iframeRef.current.contentWindow.postMessage(
                        { type: "SEEK", time: resumeTime },
                        "*"
                    );
                    iframeRef.current.contentWindow.postMessage(
                        { event: "seek", time: resumeTime },
                        "*"
                    );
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
