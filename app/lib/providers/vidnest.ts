import type {
    AudioType,
    EpisodeList,
    Provider,
    VideoSource,
} from "./types";

/**
 * VidNest — secondary provider.
 *
 * VidNest is an iframe-only provider, same shape as VidHawk: it exposes a
 * ready-to-embed player at a deterministic URL keyed by AniList id + episode +
 * language. There is nothing to search, extract, decrypt or proxy —
 * `getSources` simply constructs the embed URL and hands it back as an
 * `iframe` source so the watch page mounts it in an <iframe>, same as VidHawk.
 *
 *   https://vidnest.fun/anime/{anilistId}/{episode}/{sub|hindi|...}
 *
 * VidNest's published API docs only confirm two literal values for the final
 * path segment: `sub` (original audio + subtitles) and `hindi` (a Hindi dub
 * track, from their own worked example). A literal `dub` value is never shown
 * in the docs, and `hindi` names a specific dub *language* rather than a
 * generic "English dub" flag — mapping AnimeVerse's "English Dub" toggle to
 * `hindi` would silently serve the wrong audio track. Until VidNest documents
 * (or otherwise confirms) which value actually corresponds to English dub,
 * this adapter only serves `sub`; a `dub` request falls through to the same
 * "no source available" path any provider takes when it can't serve a
 * requested language, rather than guessing.
 *
 * VidNest's own embed page detects `window.frameElement.hasAttribute("sandbox")`
 * and refuses to render ("Please Disable Sandbox") whenever that attribute is
 * present at all, regardless of which tokens it grants. `iframeSandbox: null`
 * tells the playback surface to omit the `sandbox` attribute for this source
 * only — VidHawk's iframe (which has no such requirement) is unaffected.
 */

const VIDNEST_EMBED_BASE = "https://vidnest.fun/anime";

function buildEmbedUrl(anilistId: string, episode: number): string {
    return `${VIDNEST_EMBED_BASE}/${encodeURIComponent(anilistId)}/${episode}/sub`;
}

const vidnestProvider: Provider = {
    id: "vidnest",
    name: "VidNest",
    category: "vidnest",
    priority: 2,

    async getEpisodes(_animeId, totalEpisodes): Promise<EpisodeList> {
        // VidNest has no episode-listing API either; the watch UI sources its
        // episode list from AniList/TMDB, same as VidHawk.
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
            episode < 1 ||
            type !== "sub"
        ) {
            return [];
        }

        return [
            {
                provider: "vidnest",
                type: "sub",
                url: buildEmbedUrl(anilistId, episode),
                kind: "iframe",
                iframeSandbox: null,
            },
        ];
    },
};

export default vidnestProvider;
