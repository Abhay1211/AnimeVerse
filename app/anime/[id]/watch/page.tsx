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
import WatchEpisodeHeader from "../../../components/anime-watch/WatchEpisodeHeader";
import WatchAnimeInfo from "../../../components/anime-watch/WatchAnimeInfo";
import CommentsSection from "../../../components/CommentsSection";
import WatchControlsBar from "../../../components/anime-watch/WatchControlsBar";
import {
    buildWatchStructure,
    type Anime,
} from "../../../data/anime";
import { useAuthUser } from "../../../lib/useAuthUser";
import { useAnimeInteractions } from "../../../hooks/useAnimeInteractions";
import {
    useWatchSources,
    type AudioType,
    type WatchProvider,
} from "../../../hooks/useWatchSources";
import { useWatchProgressSync } from "../../../hooks/useWatchProgressSync";
import { useAniListProgressSync } from "../../../hooks/useAniListProgressSync";
import { getAudioPreference } from "../../../lib/playbackPreferences";

export default function WatchPage() {
    const params = useParams();
    const searchParams = useSearchParams();

    const animeId = String(params.id);
    const episode = Number(searchParams.get("episode") ?? "1");
    const rawType = searchParams.get("type");

    // Audio Preference Hierarchy:
    // 1. Explicit URL parameter (?type=dub / ?type=sub) if provided
    // 2. Persisted user preference (getAudioPreference()) if query param absent
    // 3. Fallback to "sub"
    const type: AudioType =
        rawType === "dub" || rawType === "sub"
            ? rawType
            : (typeof window !== "undefined" ? getAudioPreference() : "sub");

    const provider = searchParams.get("provider");
    const selectedProvider = provider;
    const router = useRouter();

    // Sync URL when type is missing from query string to ensure consistent bookmarking/sharing
    useEffect(() => {
        if (!rawType && animeId) {
            const query = new URLSearchParams(searchParams.toString());
            query.set("episode", String(episode));
            query.set("type", type);
            if (provider) query.set("provider", provider);
            router.replace(`/anime/${animeId}/watch?${query.toString()}`);
        }
    }, [rawType, animeId, episode, type, provider, searchParams, router]);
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
        notice: watchNotice,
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

    const currentSeasonIndex =
        structure?.seasons?.findIndex((s) => s.isCurrent) ?? -1;
    const prevSeason =
        currentSeasonIndex > 0
            ? structure?.seasons[currentSeasonIndex - 1]
            : null;
    const nextSeason =
        currentSeasonIndex !== -1 &&
        currentSeasonIndex < (structure?.seasons?.length ?? 0) - 1
            ? structure?.seasons[currentSeasonIndex + 1]
            : null;

    const hasPrev = !isMovie && episode > 1;
    const hasNext = !isMovie && episode < episodeCount;
    const canGoPrev = hasPrev || (!isMovie && episode === 1 && Boolean(prevSeason));
    const canGoNext = hasNext || (!isMovie && episode >= episodeCount && Boolean(nextSeason));

    const handleNextEpisode = useCallback(() => {
        if (hasNext) {
            goToEpisode(episode + 1);
        } else if (nextSeason) {
            const query = new URLSearchParams();
            query.set("episode", "1");
            query.set("type", type);
            if (provider) query.set("provider", provider);
            router.push(
                `/anime/${encodeURIComponent(nextSeason.id)}/watch?${query.toString()}`
            );
        }
    }, [hasNext, nextSeason, episode, type, provider, router, goToEpisode]);

    const handlePreviousEpisode = useCallback(() => {
        if (hasPrev) {
            goToEpisode(episode - 1);
        } else if (prevSeason) {
            const prevEp =
                prevSeason.episodeCount && prevSeason.episodeCount > 0
                    ? prevSeason.episodeCount
                    : 1;
            const query = new URLSearchParams();
            query.set("episode", String(prevEp));
            query.set("type", type);
            if (provider) query.set("provider", provider);
            router.push(
                `/anime/${encodeURIComponent(prevSeason.id)}/watch?${query.toString()}`
            );
        }
    }, [hasPrev, prevSeason, episode, type, provider, router, goToEpisode]);

    const handleSelectSeason = useCallback(
        (seasonId: string, targetEpisode = 1) => {
            const query = new URLSearchParams();
            query.set("episode", String(targetEpisode));
            query.set("type", type);
            if (provider) query.set("provider", provider);
            router.push(
                `/anime/${encodeURIComponent(seasonId)}/watch?${query.toString()}`
            );
        },
        [type, provider, router]
    );

    const posterForPlayer = anime?.banner ?? anime?.poster ?? null;
    const railThumbnail = anime?.poster ?? anime?.banner ?? null;
    const seasonNumber = structure?.currentSeasonNumber ?? 1;

    const {
        resumeTime,
        queueProgress,
        saveProgressNow,
        flushProgress,
        progressWriteChainRef,
    } = useWatchProgressSync({
        user,
        animeId,
        title: anime?.title,
        poster: anime?.poster,
        season: seasonNumber,
        episode,
        authLoading,
        provider: selectedProvider ?? undefined,
        audio: type,
    });

    const {
        isAniListConnected,
        syncLoading,
        syncNotice,
        aniListProgress,
        checkAutoSync,
        handleManualSync,
    } = useAniListProgressSync({
        user,
        animeId,
        episode,
        seasonNumber,
        flushProgress,
        progressWriteChainRef,
    });

    const handlePlaybackReady = useCallback(() => {}, []);

    const handlePlaybackTimeUpdate = useCallback(
        (currentTime: number, duration: number) => {
            if (currentTime >= 5 && duration > 0) {
                queueProgress(currentTime, duration);
                checkAutoSync(currentTime, duration);
            }
        },
        [checkAutoSync, queueProgress]
    );

    const handlePlaybackPause = useCallback(
        (currentTime: number, duration: number) => {
            if (currentTime >= 5 && duration > 0) {
                saveProgressNow(currentTime, duration);
                checkAutoSync(currentTime, duration);
            }
        },
        [checkAutoSync, saveProgressNow]
    );

    // Provider fallback & failover logic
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

    const [toast, setToast] = useState<string | null>(null);
    const showToast = useCallback((message: string) => {
        setToast(message);
        window.setTimeout(() => setToast(null), 2400);
    }, []);

    const {
        saved,
        savedStatus,
        savedLoading,
        savedPending,
        toggleSaved,
        setSavedStatus,
        removeSaved,
        favorite,
        favoriteLoading,
        favoritePending,
        toggleFavorite,
    } = useAnimeInteractions({
        anime,
        user,
        authLoading,
        onNotify: showToast,
    });

    const currentEpisodeMeta = railEpisodes.find((e) => e.number === episode);
    const currentEpisodeTitle = currentEpisodeMeta?.title;

    return (
        <main className="min-h-screen bg-[#0f0d0b] pb-[calc(7.5rem+env(safe-area-inset-bottom,24px))] pt-3 sm:pt-4 text-[#f5f0e8]">
            <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-6 lg:px-8">
                {/* Toast feedback notification */}
                {toast && (
                    <div
                        role="status"
                        aria-live="polite"
                        className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 rounded-xl border border-[#2e2720] bg-[#171411] px-4 py-2 text-xs font-mono font-medium text-[#c29b68] transition"
                    >
                        {toast}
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

                {/* Main grid — desktop: 2-column with sticky episode sidebar.
                    Mobile: single-column stacked in natural priority sequence:
                    Player -> Episode Header & Actions -> Playback Controls ->
                    Episode Rail -> Anime Info Card -> Comments. */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_400px] items-start">
                    {/* 1. Video Player */}
                    <div className="min-w-0 lg:col-start-1 lg:row-start-1 space-y-3">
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
                            onPreviousEpisode={canGoPrev ? handlePreviousEpisode : undefined}
                            onNextEpisode={canGoNext ? handleNextEpisode : undefined}
                            onSelectEpisode={goToEpisode}
                            onSelectSeason={handleSelectSeason}
                            currentEpisode={episode}
                            totalEpisodes={episodeCount}
                            hasNextEpisode={canGoNext}
                            nextEpisode={hasNext ? episode + 1 : nextSeason ? 1 : undefined}
                            animeId={animeId}
                            idMal={anime?.idMal ?? null}
                            seasons={structure?.seasons}
                            resumeTime={resumeTime}
                            onPlaybackReady={handlePlaybackReady}
                            onPlaybackTimeUpdate={handlePlaybackTimeUpdate}
                            onPlaybackPause={handlePlaybackPause}
                        />

                        {displayError && (
                            <div className="rounded-xl border border-red-500/20 bg-red-950/20 p-4 text-center space-y-3">
                                <p className="font-mono text-xs text-red-300">{displayError}</p>
                                <div className="flex flex-wrap items-center justify-center gap-2">
                                    {servers
                                        .filter((s) => s.id !== selectedProvider)
                                        .map((s) => (
                                            <button
                                                key={s.id}
                                                type="button"
                                                onClick={() => goToProvider(s.id)}
                                                className="cursor-pointer rounded-lg border border-[#2e2720] bg-[#1e1a16] px-3.5 py-2 font-mono text-xs font-semibold text-[#c29b68] transition hover:border-[#c29b68] hover:bg-[#2e2720]"
                                            >
                                                Try {s.name}
                                            </button>
                                        ))}
                                    <Link
                                        href={`/anime/${animeId}`}
                                        className="inline-block rounded-lg border border-[#2e2720] bg-[#1e1a16] px-3.5 py-2 text-xs font-medium text-[#a89f91] transition hover:border-[#6e665b] hover:text-[#f5f0e8]"
                                    >
                                        Back to anime
                                    </Link>
                                </div>
                            </div>
                        )}

                        {/* Graceful fallback notice (e.g. DUB unavailable -> fallback to SUB) */}
                        {watchNotice && !displayError && (
                            <div className="mt-3 p-3 rounded-lg border border-[#c29b68]/40 bg-[#1e1a16] text-[#c29b68] font-mono text-xs flex items-center justify-between gap-2 animate-fade-in">
                                <span>{watchNotice}</span>
                            </div>
                        )}
                    </div>

                    {/* 2. Episode Information and Actions (Immediately beneath player) */}
                    <div className="min-w-0 lg:col-start-1 lg:row-start-2">
                        <WatchEpisodeHeader
                            anime={anime}
                            animeId={animeId}
                            episode={episode}
                            episodeTitle={currentEpisodeTitle}
                            seasonNumber={seasonNumber}
                            isMovie={isMovie}
                            hasPrev={hasPrev}
                            hasNext={hasNext}
                            onPrevEpisode={() => goToEpisode(episode - 1)}
                            onNextEpisode={() => goToEpisode(episode + 1)}
                            saved={saved}
                            savedStatus={savedStatus}
                            savedLoading={savedLoading}
                            savedPending={savedPending}
                            favorite={favorite}
                            favoriteLoading={favoriteLoading}
                            favoritePending={favoritePending}
                            onToggleSaved={toggleSaved}
                            onSelectStatus={setSavedStatus}
                            onRemoveSaved={removeSaved}
                            onToggleFavorite={toggleFavorite}
                            isAniListConnected={isAniListConnected}
                        />
                    </div>

                    {/* 3. Audio and Provider Controls */}
                    <div className="min-w-0 lg:col-start-1 lg:row-start-3">
                        <WatchControlsBar
                            type={type}
                            selectedProvider={selectedProvider}
                            servers={servers}
                            onSelectType={goToType}
                            onSelectProvider={goToProvider}
                        />
                    </div>

                    {/* 4. Episode Sidebar (Beside player on desktop; stacked under controls on mobile) */}
                    <aside className="min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-5 lg:sticky lg:top-4 lg:self-start">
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

                    {/* 5. Anime Information Card */}
                    {anime && (
                        <div className="min-w-0 lg:col-start-1 lg:row-start-4">
                            <WatchAnimeInfo
                                anime={anime}
                                animeId={animeId}
                                episode={episode}
                                isMovie={isMovie}
                                isAniListConnected={isAniListConnected}
                                aniListProgress={aniListProgress}
                                syncLoading={syncLoading}
                                syncNotice={syncNotice}
                                onManualSync={handleManualSync}
                            />
                        </div>
                    )}

                    {/* 6. Comments Section */}
                    <div className="min-w-0 lg:col-start-1 lg:row-start-5">
                        <CommentsSection
                            animeId={animeId}
                            episode={episode}
                            isMovie={isMovie}
                        />
                    </div>
                </div>
            </div>

            <AnimeNavbar />
        </main>
    );
}
