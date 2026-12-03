import type {
    AudioType,
    EpisodeList,
    Provider,
    SourceResolutionMeta,
    VideoSource,
} from "./types";

/**
 * MegaPlay — primary provider.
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
 *
 * A constructed URL is not the same thing as a playable episode: an AniList
 * id MegaPlay doesn't carry, or an out-of-range episode number, still
 * resolves to a real page at this URL — an HTML "Error Code: 404" page,
 * served with HTTP 200. A browser iframe mounting that page looks
 * indistinguishable from a real player until a human reads it. `getSources`
 * therefore resolves the embed server-side first and only returns the
 * source once the response is confirmed to be an actual player page (its
 * `<title>` is always `File <fileId> - MegaPlay`; an error page's is
 * `Error - MegaPlay`). An unconfirmed candidate returns `[]`, the same shape
 * as "this provider has nothing for this episode" everywhere else in the
 * provider layer, so the existing priority-ordered failover on the watch
 * page automatically moves on to the next provider.
 *
 * MegaPlay also serves a second, independent embed keyed by MyAnimeList id
 * instead of AniList id (`/stream/mal/{malId}/{episode}/{lang}`) — its own
 * separate catalogue mapping, not a guess or an invented id. Some entries
 * (bridge SPECIALs especially, but not only those) can be indexed under one
 * id scheme and not the other. When the caller already knows the entry's
 * `idMal` (AniList reports it directly), an AniList-keyed miss falls back
 * to the MAL-keyed embed — still real MegaPlay content for the exact same
 * anime/episode/language, just addressed a different documented way —
 * before this provider gives up and hands off to the next one.
 */

const MEGAPLAY_EMBED_BASE_ANI = "https://megaplay.buzz/stream/ani";
const MEGAPLAY_EMBED_BASE_MAL = "https://megaplay.buzz/stream/mal";
const MEGAPLAY_VALID_TITLE = /<title>\s*File\s+\d+\s*-\s*MegaPlay\s*<\/title>/i;
const VALIDATION_TIMEOUT_MS = 6000;

const ANILIST_API = "https://graphql.anilist.co";
const IDMAL_QUERY = "query($id:Int){Media(id:$id){idMal}}";

/**
 * Looks up just `idMal` for an AniList id, for when the caller doesn't
 * already know it. Deliberately only called from the MAL-fallback branch
 * below, AFTER the AniList-keyed embed has already failed validation — the
 * common case is that the AniList-keyed embed works fine, and this extra
 * round trip would be pure waste on every one of those requests if it ran
 * upfront instead. A single scalar field, cached for a day (this value
 * never changes for a given anime), so repeat lookups are free.
 */
async function resolveIdMal(animeId: string): Promise<number | null> {
    try {
        const response = await fetch(ANILIST_API, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                query: IDMAL_QUERY,
                variables: { id: Number(animeId) },
            }),
            next: { revalidate: 86400 },
            signal: AbortSignal.timeout(8000),
        });

        if (!response.ok) return null;

        const json = await response.json();
        const idMal = json?.data?.Media?.idMal;

        return typeof idMal === "number" ? idMal : null;
    } catch {
        return null;
    }
}

function buildAniEmbedUrl(
    anilistId: string,
    episode: number,
    type: AudioType
): string {
    return `${MEGAPLAY_EMBED_BASE_ANI}/${encodeURIComponent(anilistId)}/${episode}/${type}`;
}

function buildMalEmbedUrl(
    malId: number,
    episode: number,
    type: AudioType
): string {
    return `${MEGAPLAY_EMBED_BASE_MAL}/${malId}/${episode}/${type}`;
}

/**
 * Confirms `url` is a real MegaPlay player page rather than one of its
 * "Error Code: 404/410" pages (both served as HTTP 200). MegaPlay also
 * blocks requests with no `Referer` header at all (a separate "Error Code:
 * 410" page) — a browser `<iframe>` always sends one, so this sends one too
 * rather than mistaking that guard for a genuinely missing episode.
 */
async function isPlayableEmbed(url: string): Promise<boolean> {
    const controller = new AbortController();
    const timeout = setTimeout(
        () => controller.abort(),
        VALIDATION_TIMEOUT_MS
    );

    try {
        const response = await fetch(url, {
            headers: {
                Referer: "https://megaplay.buzz/",
                "User-Agent": "Mozilla/5.0",
            },
            signal: controller.signal,
        });

        if (!response.ok) return false;

        const html = await response.text();
        return MEGAPLAY_VALID_TITLE.test(html);
    } catch {
        // Network failure / timeout — treat the candidate as unconfirmed
        // rather than risk mounting a page that was never actually checked.
        return false;
    } finally {
        clearTimeout(timeout);
    }
}

const megaplayProvider: Provider = {
    id: "megaplay",
    name: "MegaPlay",
    category: "megaplay",
    priority: 1,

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
        type: AudioType,
        meta?: SourceResolutionMeta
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
        const aniUrl = buildAniEmbedUrl(anilistId, episode, audio);

        if (await isPlayableEmbed(aniUrl)) {
            return [
                {
                    provider: "megaplay",
                    type: audio,
                    url: aniUrl,
                    kind: "iframe",
                    iframeSandbox: null,
                },
            ];
        }

        // The caller (the watch page) usually already knows `idMal` from its
        // own anime-detail fetch, but that fetch does substantially more
        // work than this route (AniList + TMDB artwork + a franchise-chain
        // walk) and can still be in flight on a fresh page load — resolve it
        // ourselves rather than silently skipping a real fallback just
        // because the client request happened to race ahead of it.
        const malId =
            meta?.idMal ?? (await resolveIdMal(anilistId));

        if (Number.isInteger(malId) && (malId as number) > 0) {
            const malUrl = buildMalEmbedUrl(malId as number, episode, audio);

            if (await isPlayableEmbed(malUrl)) {
                return [
                    {
                        provider: "megaplay",
                        type: audio,
                        url: malUrl,
                        kind: "iframe",
                        iframeSandbox: null,
                    },
                ];
            }
        }

        return [];
    },
};

export default megaplayProvider;
