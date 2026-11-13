import type {
    AudioType,
    EpisodeList,
    Provider,
    VideoSource,
} from "./types";

/**
 * VidRift — secondary provider (priority 2).
 *
 * VidRift is an iframe-based provider for anime:
 *   Sub: https://embed.vidrift.net/embed/anilist/{anilist_id}/{episode}?fs=parent
 *   Dub: https://embed.vidrift.net/embed/anilist/{anilist_id}/{episode}?dub=1&fs=parent
 *
 * Requirements:
 * - Uses AniList ID + episode.
 * - Dynamic URL generation.
 * - Respects AudioType: appends `dub=1` when audio is "dub".
 * - Fullscreen: appends `fs=parent` so that the player delegates fullscreen
 *   to AnimeVerse's parent container via `vidrift:fullscreen` postMessage events.
 *   This enables seamless episode switching inside fullscreen without browser exits.
 * - iframe provider (`kind: "iframe"`).
 * - No `sandbox` attribute (`iframeSandbox: null`), as required by VidRift's documentation.
 */

const VIDRIFT_EMBED_BASE = "https://embed.vidrift.net/embed/anilist";

function buildEmbedUrl(
    anilistId: string,
    episode: number,
    audio: AudioType
): string {
    const params = new URLSearchParams();
    if (audio === "dub") {
        params.set("dub", "1");
    }
    // fs=parent delegates fullscreen to the host page wrapper so episode navigation in fullscreen never drops fullscreen
    params.set("fs", "parent");

    return `${VIDRIFT_EMBED_BASE}/${encodeURIComponent(anilistId)}/${episode}?${params.toString()}`;
}

const vidriftProvider: Provider = {
    id: "vidrift",
    name: "VidRift",
    category: "vidrift",
    priority: 2,

    async getEpisodes(_animeId, totalEpisodes): Promise<EpisodeList> {
        // VidRift has no episode-listing API needed here; the watch UI sources
        // its episode list from AniList/TMDB.
        return {
            episodes: [],
            totalEpisodes:
                totalEpisodes && totalEpisodes > 0 ? totalEpisodes : 0,
        };
    },

    async getSources(
        animeId,
        episode,
        type: AudioType
    ): Promise<VideoSource[]> {
        const anilistId = animeId?.trim() ?? "";

        if (
            !/^\d+$/.test(anilistId) ||
            !Number.isInteger(episode) ||
            episode < 1
        ) {
            return [];
        }

        const audio: AudioType = type === "dub" ? "dub" : "sub";

        return [
            {
                provider: "vidrift",
                type: audio,
                url: buildEmbedUrl(anilistId, episode, audio),
                kind: "iframe",
                iframeSandbox: null,
            },
        ];
    },
};

export default vidriftProvider;

