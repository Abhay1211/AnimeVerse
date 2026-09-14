import type {
    AudioType,
    EpisodeList,
    Provider,
    VideoSource,
} from "./types";

/**
 * MegaPlay — tertiary provider.
 *
 * MegaPlay is an iframe-only provider, same shape as VidHawk/VidNest: it
 * exposes a ready-to-embed player at a deterministic URL keyed by AniList id +
 * episode + language. There is nothing to search, extract, decrypt or proxy —
 * `getSources` simply constructs the embed URL and hands it back as an
 * `iframe` source so the watch page mounts it in an <iframe>.
 *
 *   https://megaplay.buzz/stream/ani/{anilistId}/{episode}/{sub|dub}
 *
 * This replaces the previous megaplay-sdk.ts adapter, which resolved a direct
 * HLS stream via MegaPlay's `/stream/getSources` endpoint through our own
 * player + HLS proxy. That endpoint now returns an encrypted payload with no
 * plaintext stream URL (see the [[megaplay-getsources-broken]] memory) —
 * MegaPlay's own documented, supported integration path is this iframe embed
 * instead, so that's what this adapter uses. No HLS extraction, no proxy, no
 * `enc` parsing.
 *
 * MegaPlay's own embed page also refuses to run inside ANY sandboxed iframe
 * (confirmed live: with the default sandbox it renders "Opss! Sandboxed our
 * player is not allowed. Remove sandbox to use it."), same as VidNest.
 * `iframeSandbox: null` tells the playback surface to omit the `sandbox`
 * attribute for this source only — VidHawk's sandboxed iframe is unaffected.
 */

const MEGAPLAY_EMBED_BASE = "https://megaplay.buzz/stream/ani";

function buildEmbedUrl(
    anilistId: string,
    episode: number,
    type: AudioType
): string {
    return `${MEGAPLAY_EMBED_BASE}/${encodeURIComponent(anilistId)}/${episode}/${type}`;
}

const megaplayProvider: Provider = {
    id: "megaplay",
    name: "MegaPlay",
    category: "megaplay",
    priority: 3,

    async getEpisodes(_animeId, totalEpisodes): Promise<EpisodeList> {
        // MegaPlay has no episode-listing API either; the watch UI sources
        // its episode list from AniList/TMDB, same as VidHawk/VidNest.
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
                provider: "megaplay",
                type: audio,
                url: buildEmbedUrl(anilistId, episode, audio),
                kind: "iframe",
                iframeSandbox: null,
            },
        ];
    },
};

export default megaplayProvider;
