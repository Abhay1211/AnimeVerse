"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import VideoPlayer from "../../../components/VideoPlayer";
import EpisodeRail, {
    type RailEpisode,
} from "../../../components/EpisodeRail";
import AnimeNavbar from "../../../components/AnimeNavbar";
import WatchBreadcrumbs from "../../../components/anime-watch/WatchBreadcrumbs";
import WatchAnimeInfo from "../../../components/anime-watch/WatchAnimeInfo";
import CommentsSection from "../../../components/CommentsSection";
import WatchControlsBar from "../../../components/anime-watch/WatchControlsBar";
import {
    buildWatchStructure,
    type Anime,
} from "../../../data/anime";
import { useAuthUser } from "../../../lib/useAuthUser";
import {
    useWatchSources,
    type AudioType,
    type WatchProvider,
} from "../../../hooks/useWatchSources";
import { useWatchProgressSync } from "../../../hooks/useWatchProgressSync";
import { useAniListProgressSync } from "../../../hooks/useAniListProgressSync";

export default function WatchPage() {
    const params = useParams();
    const searchParams = useSearchParams();

    const animeId = String(params.id);
    const episode = Number(searchParams.get("episode") ?? "1");
    const type: AudioType =
        searchParams.get("type") === "dub" ? "dub" : "sub";

    const provider = searchParams.get("provider");
    const selectedProvider = provider;
    const router = useRouter();
    const { user, loading: authLoading } = useAuthUser();
    type EpisodeImage = {
        title: string | null;
        thumbnail: string | null;
    };

    const [anime, setAnime] = useState<Anime | null>(null);
    const [airingRefreshKey, setAiringRefreshKey] = useState(0);
    const [tmdbEpisodes, setTmdbEpisodes] = useState<{
        animeId: string;
        map: Map<number, EpisodeImage>;
    } | null>(null);

    const {
        source,
        providerList,
        loading: displayLoading,
        error: displayError,
        providerSessionKey,
        handleProviderFailure,
    } = useWatchSources({
        animeId,
        episode,
        type,
        provider,
        idMal: anime?.idMal,
    });

    // Surrounding watch-page UI (title, seasons, episodes, airing) comes from
    // the existing anime-detail endpoint. Playback does not depend on it.
    // Re-fetched when the airing countdown elapses (airingRefreshKey).
    useEffect(() => {
        if (!animeId) return;

        let cancelled = false;

        fetch(`/api/anime/${encodeURIComponent(animeId)}`)
            .then((response) =>
                response.ok ? response.json() : null
            )
            .then((data: Anime | { error: string } | null) => {
                if (!cancelled && data && !("error" in data)) {
                    setAnime(data);
                }
            })
            .catch(() => {
                /* non-critical — the player still works without it */
            });

        return () => {
            cancelled = true;
        };
    }, [animeId, airingRefreshKey]);

    // Single normalization pass: real TV seasons, movies, episode count.
    const structure = useMemo(
        () => (anime ? buildWatchStructure(anime) : null),
        [anime]
    );

    const isMovie = structure?.currentIsMovie ?? false;

    // Episode-specific stills/titles from TMDB. Only applied when the entry
    // we're watching is the first TV season, where AniList episode N maps
    // cleanly onto TMDB's absolute episode N (later seasons of a franchise
    // have an unknown offset, so we leave those to streamingEpisodes).
    const canMapTmdb =
        structure != null &&
        !structure.currentIsMovie &&
        structure.currentSeasonNumber === 1 &&
        !!anime?.title;

    useEffect(() => {
        if (!canMapTmdb || !anime?.title) return;

        let cancelled = false;
        const params = new URLSearchParams({ title: anime.title });
        if (anime.year) params.set("year", String(anime.year));

        fetch(
            `/api/anime/${encodeURIComponent(
                animeId
            )}/episodes?${params.toString()}`
        )
            .then((response) =>
                response.ok ? response.json() : null
            )
            .then(
                (
                    data: {
                        episodes?: ({ number: number } & EpisodeImage)[];
                    } | null
                ) => {
                    if (cancelled || !data?.episodes) return;

                    const map = new Map<number, EpisodeImage>();

                    for (const entry of data.episodes) {
                        if (!map.has(entry.number)) {
                            map.set(entry.number, {
                                title: entry.title,
                                thumbnail: entry.thumbnail,
                            });
                        }
                    }

                    setTmdbEpisodes({ animeId, map });
                }
            )
            .catch(() => {
                /* non-critical — falls back to anime artwork */
            });

        return () => {
            cancelled = true;
        };
    }, [animeId, anime?.title, anime?.year, canMapTmdb]);

    const episodeCount = useMemo(() => {
        if (isMovie) return 1;
        return Math.max(structure?.episodeCount ?? 0, episode, 1);
    }, [isMovie, structure, episode]);

    // Merge AniList streamingEpisodes (title + thumbnail) into the list.
    const episodeMeta = useMemo(() => {
        const map = new Map<
            number,
            { title: string; thumbnail: string | null }
        >();

        for (const entry of anime?.streamingEpisodes ?? []) {
            if (!map.has(entry.number)) {
                map.set(entry.number, {
                    title: entry.title,
                    thumbnail: entry.thumbnail,
                });
            }
        }

        return map;
    }, [anime]);

    const tmdbMap =
        tmdbEpisodes?.animeId === animeId
            ? tmdbEpisodes.map
            : null;

    const railEpisodes = useMemo<RailEpisode[]>(
        () =>
            Array.from({ length: episodeCount }, (_, index) => {
                const number = index + 1;
                const meta = episodeMeta.get(number);
                const tmdb = tmdbMap?.get(number);

                return {
                    number,
                    // Prefer the fansite-style AniList title, then TMDB's.
                    title: meta?.title ?? tmdb?.title ?? undefined,
                    // Prefer the TMDB still (consistent per-episode frame),
                    // then the AniList thumbnail.
                    thumbnail:
                        tmdb?.thumbnail ?? meta?.thumbnail ?? null,
                    providerCount: providerList.length || 1,
                };
            }),
        [episodeCount, episodeMeta, tmdbMap, providerList.length]
    );

    const pushWatch = useCallback(
        (next: {
            episode?: number;
            type?: AudioType;
            provider?: string;
        }) => {
            const query = new URLSearchParams();
            query.set("episode", String(next.episode ?? episode));
            query.set("type", next.type ?? type);
            const nextProvider = next.provider ?? provider;
            if (nextProvider) query.set("provider", nextProvider);

            router.push(
                `/anime/${animeId}/watch?${query.toString()}`
            );
        },
        [animeId, episode, type, provider, router]
    );

    const goToEpisode = useCallback(
        (next: number) => {
            if (next < 1 || next === episode) return;
            pushWatch({ episode: next });
        },
        [episode, pushWatch]
    );

    const goToType = useCallback(
        (next: AudioType) => {
            if (next === type) return;
            pushWatch({ type: next });
        },
        [type, pushWatch]
    );

    const goToProvider = useCallback(
        (next: string) => {
            if (next === provider) return;
            pushWatch({ provider: next });
        },
        [provider, pushWatch]
    );

    const onAiringElapsed = useCallback(() => {
        setAiringRefreshKey((key) => key + 1);
    }, []);

    const hasPrev = !isMovie && episode > 1;
    const hasNext = !isMovie && episode < episodeCount;

    const posterForPlayer = anime?.banner ?? anime?.poster ?? null;
    const railThumbnail = anime?.poster ?? anime?.banner ?? null;
    const seasonNumber = structure?.currentSeasonNumber ?? 1;

    const {
        resumeTime,
        queueProgress,
        saveProgressNow,
        flushProgress,
        latestProgressRef,
        progressWriteChainRef,
    } = useWatchProgressSync({
        user,
        animeId,
        title: anime?.title,
        poster: anime?.poster,
        season: seasonNumber,
        episode,
        authLoading,
    });

    const {
        isAniListConnected,
        syncLoading,
        syncNotice,
        checkAutoSync,
        handleManualSync,
    } = useAniListProgressSync({
        user,
        animeId,
        episode,
        seasonNumber,
        latestProgressRef,
        flushProgress,
        progressWriteChainRef,
    });

    const [isPlayingSession, setIsPlayingSession] = useState(false);

    const handlePlaybackReady = useCallback(
        (duration: number) => {
            setIsPlayingSession(true);
            const currentPosition =
                latestProgressRef.current?.currentTime ?? resumeTime ?? 0;
            const validDuration = duration > 0 ? duration : 1440;
            queueProgress(currentPosition, validDuration);
            checkAutoSync(currentPosition, validDuration);
        },
        [checkAutoSync, latestProgressRef, queueProgress, resumeTime]
    );
    const handlePlaybackTimeUpdate = useCallback(
        (currentTime: number, duration: number) => {
            setIsPlayingSession(true);
            queueProgress(currentTime, duration);
            checkAutoSync(currentTime, duration);
        },
        [checkAutoSync, queueProgress]
    );
    const handlePlaybackPause = useCallback(
        (currentTime: number, duration: number) => {
            setIsPlayingSession(false);
            saveProgressNow(currentTime, duration);
            checkAutoSync(currentTime, duration);
        },
        [checkAutoSync, saveProgressNow]
    );

    // Heartbeat ticker: keeps progress alive while video is playing even for cross-origin embeds
    useEffect(() => {
        if (!isPlayingSession || !user || !anime) return;

        const interval = setInterval(() => {
            if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
            const snapshot = latestProgressRef.current;
            if (snapshot) {
                const nextTime = snapshot.currentTime + 10;
                queueProgress(nextTime, snapshot.duration);
                checkAutoSync(nextTime, snapshot.duration);
            }
        }, 10_000);

        return () => clearInterval(interval);
    }, [isPlayingSession, user, anime, queueProgress, checkAutoSync, latestProgressRef]);

    // The player started but the iframe never actually came up (see
    // VideoPlayer's `onSourceUnavailable` — its native load failed, a
    // network-level reachability check failed, or it simply never loaded
    // within a generous window). Route this through the same failover chain
    // as a resolver-side "no source" failure.
    const handlePlaybackSourceUnavailable = useCallback(() => {
        if (!selectedProvider) return;

        handleProviderFailure(
            selectedProvider,
            providerList.map((entry) => entry.id)
        );
    }, [selectedProvider, providerList, handleProviderFailure]);

    const servers: WatchProvider[] =
        providerList.length > 0
            ? providerList
            : selectedProvider
            ? [{ id: selectedProvider, name: selectedProvider }]
            : [];

    return (
        <main className="min-h-screen bg-black pb-[calc(6rem+env(safe-area-inset-bottom,0px))] pt-4 text-white">
            <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-8">
                {/* Ad notice — visible for every provider (manual selection or
                    automatic failover), not just VidNest. Sits above the
                    breadcrumb/player, never overlaps either. Text/styling
                    unchanged; only the provider restriction was removed. */}
                {selectedProvider && (
                    <div
                        role="status"
                        aria-live="polite"
                        className="mb-1 overflow-hidden rounded-lg border border-white/10 bg-white/[0.03]"
                    >
                        <div className="vidnest-notice-track">
                            <span className="whitespace-nowrap px-4 py-1.5 font-mono text-[11px] text-white/50">
                                VidNest notice: One ad may open per episode when playback is started. This ad is provided by VidNest and is not controlled by AnimeVerse.
                            </span>
                            <span
                                aria-hidden="true"
                                className="whitespace-nowrap px-4 py-1.5 font-mono text-[11px] text-white/50"
                            >
                                VidNest notice: One ad may open per episode when playback is started. This ad is provided by VidNest and is not controlled by AnimeVerse.
                            </span>
                        </div>
                    </div>
                )}

                {/* Breadcrumb / episode nav */}
                <WatchBreadcrumbs
                    animeId={animeId}
                    animeTitle={anime?.title}
                    episode={episode}
                    seasonNumber={seasonNumber}
                    isMovie={isMovie}
                    hasPrev={hasPrev}
                    hasNext={hasNext}
                    onPrevEpisode={() => goToEpisode(episode - 1)}
                    onNextEpisode={() => goToEpisode(episode + 1)}
                />

                {/* Main grid — desktop: ~2/3 player, ~1/3 episode sidebar.
                    The sidebar stays a narrow fixed column; the player fills
                    whatever's left (never the full width). */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
                    {/* LEFT */}
                    <div className="min-w-0">
                        <VideoPlayer
                            src={source?.url ?? null}
                            sessionKey={providerSessionKey}
                            sourceKind={source?.kind ?? "iframe"}
                            isHLS={source?.isHLS}
                            iframeSandbox={source?.iframeSandbox}
                            language={type}
                            poster={posterForPlayer}
                            subtitles={source?.subtitles}
                            title={
                                isMovie
                                    ? anime?.title
                                    : `Episode ${episode}`
                            }
                            loading={displayLoading}
                            error={displayError}
                            onSourceUnavailable={handlePlaybackSourceUnavailable}
                            onPreviousEpisode={hasPrev ? () => goToEpisode(episode - 1) : undefined}
                            onNextEpisode={hasNext ? () => goToEpisode(episode + 1) : undefined}
                            resumeTime={resumeTime}
                            onPlaybackReady={handlePlaybackReady}
                            onPlaybackTimeUpdate={handlePlaybackTimeUpdate}
                            onPlaybackPause={handlePlaybackPause}
                        />

                        {displayError && (
                            <div className="mt-3 text-center">
                                <Link
                                    href={`/anime/${animeId}`}
                                    className="inline-block rounded-md border border-white/12 px-3.5 py-1.5 font-mono text-[11px] text-white/60 transition hover:border-white/30 hover:text-white"
                                >
                                    Back to anime
                                </Link>
                            </div>
                        )}

                        {/* Compact anime info card — poster/rating/title,
                            genres, synopsis, quick metadata. Reuses the same
                            anime-detail fetch already on this page; no new
                            request. */}
                        {anime && (
                            <WatchAnimeInfo
                                anime={anime}
                                animeId={animeId}
                                episode={episode}
                                isMovie={isMovie}
                                isAniListConnected={isAniListConnected}
                                syncLoading={syncLoading}
                                syncNotice={syncNotice}
                                onManualSync={handleManualSync}
                            />
                        )}

                        {/* Video hosts / language / server / episodes */}
                        <WatchControlsBar
                            type={type}
                            selectedProvider={selectedProvider}
                            servers={servers}
                            hasPrev={hasPrev}
                            hasNext={hasNext}
                            isMovie={isMovie}
                            onSelectType={goToType}
                            onSelectProvider={goToProvider}
                            onPrevEpisode={() =>
                                goToEpisode(episode - 1)
                            }
                            onNextEpisode={() =>
                                goToEpisode(episode + 1)
                            }
                        />

                        {/* Comments section */}
                        <CommentsSection
                            animeId={animeId}
                            episode={episode}
                            isMovie={isMovie}
                        />
                    </div>

                    {/* RIGHT */}
                    <aside className="min-w-0">
                        <EpisodeRail
                            seasons={structure?.seasons ?? []}
                            movies={structure?.movies ?? []}
                            isMovie={isMovie}
                            episodes={railEpisodes}
                            currentEpisode={episode}
                            language={type}
                            animeTitle={anime?.title ?? ""}
                            bannerImage={
                                anime?.banner ?? anime?.poster ?? null
                            }
                            fallbackThumbnail={railThumbnail}
                            nextAiring={
                                anime?.nextAiringEpisode ?? null
                            }
                            onSelectEpisode={goToEpisode}
                            onAiringElapsed={onAiringElapsed}
                        />
                    </aside>
                </div>
            </div>

            <AnimeNavbar />
        </main>
    );
}
