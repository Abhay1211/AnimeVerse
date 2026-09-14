"use client";

import dynamic from "next/dynamic";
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
    if (implementation === "iframe") {
        // `undefined` -> not set by this source -> DEFAULT_IFRAME_SANDBOX (VidHawk).
        // `null` -> explicitly no sandbox attribute at all (VidNest).
        const sandboxAttr =
            iframeSandbox === null
                ? undefined
                : iframeSandbox ?? DEFAULT_IFRAME_SANDBOX;

        return (
            <iframe
                key={reloadToken}
                src={url}
                title={title ?? "Video player"}
                width="100%"
                height="100%"
                className="absolute inset-0 h-full w-full"
                style={{ aspectRatio: "16 / 9", border: 0 }}
                allow="autoplay; fullscreen; picture-in-picture; encrypted-media; screen-wake-lock"
                sandbox={sandboxAttr}
                allowFullScreen
                referrerPolicy="origin"
                onLoad={onReady}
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
