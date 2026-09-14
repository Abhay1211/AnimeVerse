export type AudioType = "sub" | "dub";

export type ProviderCategory =
    | "vidhawk"
    | "vidnest"
    | "megaplay";

export type VideoSourceKind = "iframe" | "direct";

export type VideoSubtitle = {
    url: string;
    language: string;
};

export type VideoSource = {
    provider: string;
    type: AudioType;
    url: string;
    /** How the URL must be mounted by the playback surface. */
    kind?: VideoSourceKind;
    quality?: string;
    subtitles?: VideoSubtitle[];
    /** Request metadata returned by a server-side stream resolver. */
    headers?: Record<string, string>;
    /** Whether the source is an HLS manifest. */
    isHLS?: boolean;
    /**
     * iframe `sandbox` attribute override for `kind: "iframe"` sources.
     * `undefined` (the default) keeps the playback surface's normal sandboxed
     * embed; an explicit `null` omits the `sandbox` attribute entirely — for
     * embeds (e.g. VidNest) that detect any `sandbox` attribute at all and
     * refuse to run regardless of which tokens are granted.
     */
    iframeSandbox?: string | null;
};

export type AnimeEpisode = {
    number: number;
    title?: string;
    sources: VideoSource[];
};

export type EpisodeList = {
    episodes: AnimeEpisode[];
    totalEpisodes: number;
};

export type Provider = {
    id: string;
    name: string;

    category: ProviderCategory;
    priority: number;

    getEpisodes(
        animeId: string,
        totalEpisodes: number | null
    ): Promise<EpisodeList>;

    getSources(
        animeId: string,
        episode: number,
        type: AudioType
    ): Promise<VideoSource[]>;
};
