/**
 * Loads the official YouTube IFrame Player API once and shares it across
 * every hover-preview instance. Needed (rather than a plain <iframe src=...>)
 * because detecting/recovering from blocked audible autoplay requires the
 * player's JS control surface (playVideo/mute/getPlayerState) — URL query
 * params alone can't react to the browser silently refusing to play audio.
 */

type YouTubeIframeApi = {
    Player: new (
        element: HTMLElement,
        options: {
            videoId: string;
            host?: string;
            playerVars?: Record<string, string | number>;
            events?: {
                onReady?: (event: { target: YouTubePlayer }) => void;
                onStateChange?: (event: {
                    target: YouTubePlayer;
                    data: number;
                }) => void;
                onError?: (event: { target: YouTubePlayer; data: number }) => void;
                /**
                 * Fires when the browser blocks a `playVideo()`/autoplay
                 * attempt (Chrome's autoplay policy, most commonly). Official
                 * YouTube IFrame API event — see
                 * https://developers.google.com/youtube/iframe_api_reference#onAutoplayBlocked
                 */
                onAutoplayBlocked?: (event: { target: YouTubePlayer }) => void;
            };
        }
    ) => YouTubePlayer;
    PlayerState: {
        PLAYING: number;
        BUFFERING: number;
    };
};

export type YouTubePlayer = {
    playVideo: () => void;
    mute: () => void;
    unMute: () => void;
    isMuted: () => boolean;
    setVolume: (volume: number) => void;
    getPlayerState: () => number;
    getIframe: () => HTMLIFrameElement;
    destroy: () => void;
};

declare global {
    interface Window {
        YT?: YouTubeIframeApi;
        onYouTubeIframeAPIReady?: () => void;
    }
}

let apiPromise: Promise<YouTubeIframeApi> | null = null;

export function loadYouTubeIframeApi(): Promise<YouTubeIframeApi> {
    if (typeof window === "undefined") {
        return Promise.reject(new Error("No window"));
    }

    if (window.YT?.Player) {
        return Promise.resolve(window.YT);
    }

    if (apiPromise) return apiPromise;

    apiPromise = new Promise((resolve) => {
        const previousCallback = window.onYouTubeIframeAPIReady;

        window.onYouTubeIframeAPIReady = () => {
            previousCallback?.();
            if (window.YT) resolve(window.YT);
        };

        const existing = document.querySelector(
            'script[src="https://www.youtube.com/iframe_api"]'
        );

        if (!existing) {
            const script = document.createElement("script");
            script.src = "https://www.youtube.com/iframe_api";
            script.async = true;
            document.head.appendChild(script);
        }
    });

    return apiPromise;
}
