"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import VideoPlayer from "../../../components/VideoPlayer";
import EpisodeRail, {
    type RailEpisode,
} from "../../../components/EpisodeRail";
import AnimeNavbar from "../../../components/AnimeNavbar";
import WatchBreadcrumbs from "../../../components/anime-watch/WatchBreadcrumbs";
import WatchEpisodeHeader from "../../../components/anime-watch/WatchEpisodeHeader";
import WatchAnimeInfo from "../../../components/anime-watch/WatchAnimeInfo";
import WatchControlsBar from "../../../components/anime-watch/WatchControlsBar";

const CommentsSection = dynamic(
    () => import("../../../components/CommentsSection")
);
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
import {
    getAudioPreference,
    useAutoSkip,
    useAutoPlayNext,
    useIsHydrated,
} from "../../../lib/playbackPreferences";

function isPlayerFullscreen(): boolean {
    if (typeof document === "undefined") return false;
    const doc = document as Document & {
        webkitFullscreenElement?: Element;
        mozFullScreenElement?: Element;
        msFullscreenElement?: Element;
    };
    return Boolean(
        doc.fullscreenElement ||
        doc.webkitFullscreenElement ||
        doc.mozFullScreenElement ||
        doc.msFullscreenElement
    );
}

export default function WatchPage() {
    const params = useParams();
    const searchParams = useSearchParams();

    const paramAnimeId = String(params.id);
    const [activeAnimeId, setActiveAnimeId] = useState(paramAnimeId);
    const [prevParamAnimeId, setPrevParamAnimeId] = useState(paramAnimeId);
    if (paramAnimeId !== prevParamAnimeId) {
        setPrevParamAnimeId(paramAnimeId);
        setActiveAnimeId(paramAnimeId);
    }
    const animeId = activeAnimeId;

    const [activeEpisode, setActiveEpisode] = useState<number | null>(null);
    const [prevSearchEpisode, setPrevSearchEpisode] = useState(searchParams.get("episode"));
    if (searchParams.get("episode") !== prevSearchEpisode) {
        setPrevSearchEpisode(searchParams.get("episode"));
        setActiveEpisode(null);
    }
    const episode = activeEpisode ?? Number(searchParams.get("episode") ?? "1");

    const rawType = searchParams.get("type");
    const isAutoPlayParam = searchParams.get("autoplay") === "1";
    const isAutoAdvanceParam = searchParams.get("autoadvance") === "1";
    const isFullscreenParam = searchParams.get("fullscreen") === "1";
    const [userPlaybackStarted, setUserPlaybackStarted] = useState(false);
    const [autoAdvanceTransition, setAutoAdvanceTransition] = useState(false);
    const autoPlay = isAutoPlayParam || userPlaybackStarted;
    const autoAdvance = isAutoAdvanceParam || autoAdvanceTransition;
    const [transientFullscreen, setTransientFullscreen] = useState(() => {
        if (typeof window === "undefined") return false;
        try {
            return (
                sessionStorage.getItem("animeverse_transient_fullscreen") === "1"
            );
        } catch {
            return false;
        }
    });
    const restoreFullscreen = isFullscreenParam || transientFullscreen;

    useEffect(() => {
        const handlePopState = () => {
            const match = window.location.pathname.match(/\/anime\/([^/]+)\/watch/);
            if (match && match[1]) {
                setActiveAnimeId(match[1]);
            }
            const sp = new URLSearchParams(window.location.search);
            const epNum = Number(sp.get("episode") ?? "1");
            setActiveEpisode(epNum);
        };
        window.addEventListener("popstate", handlePopState);
        return () => window.removeEventListener("popstate", handlePopState);
    }, []);

    useEffect(() => {
        if (typeof window !== "undefined") {
            try {
                sessionStorage.removeItem("animeverse_transient_fullscreen");
            } catch {
                /* ignore */
            }
            if (window.location.search.includes("fullscreen=")) {
                const cleanUrl = new URL(window.location.href);
                cleanUrl.searchParams.delete("fullscreen");
                window.history.replaceState(
                    null,
                    "",
                    cleanUrl.pathname + cleanUrl.search
                );
            }
        }
    }, [isFullscreenParam]);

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
        number: number;
        seasonNumber?: number;
        episodeNumber?: number;
        title: string | null;
        thumbnail: string | null;
    };

    const [anime, setAnime] = useState<Anime | null>(null);
    const [airingRefreshKey, setAiringRefreshKey] = useState(0);
    const [tmdbEpisodes, setTmdbEpisodes] = useState<{
        animeId: string;
        byAbs: Map<number, EpisodeImage>;
        bySeasonEp: Map<string, EpisodeImage>;
    } | null>(null);

    const [autoSkip, setAutoSkip] = useAutoSkip();
    const [autoPlayNext, setAutoPlayNext] = useAutoPlayNext();
    const autoSkipPrefsLoaded = useIsHydrated();

    const handleToggleAutoSkip = useCallback(() => {
        setAutoSkip(!autoSkip);
    }, [autoSkip, setAutoSkip]);

    const handleToggleAutoPlayNext = useCallback(() => {
        setAutoPlayNext(!autoPlayNext);
    }, [autoPlayNext, setAutoPlayNext]);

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

    // Episode-specific stills/titles from TMDB. Sourced for all TV anime
    // entries where an official title is available.
    const canMapTmdb =
        structure != null &&
        !structure.currentIsMovie &&
        !!anime?.title;

    const currentSeasonIndex =
        structure?.seasons?.findIndex((s) => s.isCurrent) ?? -1;

    // Episode offset: cumulative sum of episode counts of all preceding seasons
    // in the franchise chain (e.g. for Re:Zero S3, offset = S1(25) + S2(25) = 50).
    const episodeOffset = useMemo(() => {
        if (!structure?.seasons || currentSeasonIndex <= 0) return 0;
        let sum = 0;
        for (let i = 0; i < currentSeasonIndex; i++) {
            sum += structure.seasons[i].episodeCount ?? 0;
        }
        return sum;
    }, [structure?.seasons, currentSeasonIndex]);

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
                        episodes?: EpisodeImage[];
                    } | null
                ) => {
                    if (cancelled || !data?.episodes) return;

                    const byAbs = new Map<number, EpisodeImage>();
                    const bySeasonEp = new Map<string, EpisodeImage>();

                    for (const entry of data.episodes) {
                        if (!byAbs.has(entry.number)) {
                            byAbs.set(entry.number, entry);
                        }
                        if (
                            entry.seasonNumber != null &&
                            entry.episodeNumber != null
                        ) {
                            const key = `${entry.seasonNumber}:${entry.episodeNumber}`;
                            if (!bySeasonEp.has(key)) {
                                bySeasonEp.set(key, entry);
                            }
                        }
                    }

                    setTmdbEpisodes({ animeId, byAbs, bySeasonEp });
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

    const tmdbData =
        tmdbEpisodes?.animeId === animeId
            ? tmdbEpisodes
            : null;

    const railEpisodes = useMemo<RailEpisode[]>(
        () =>
            Array.from({ length: episodeCount }, (_, index) => {
                const number = index + 1;
                const mappedAbsNumber = episodeOffset + number;
                const meta =
                    episodeMeta.get(number) ??
                    (episodeOffset > 0
                        ? episodeMeta.get(mappedAbsNumber)
                        : undefined);

                // Priority lookup:
                // 1. Season-specific: TMDB season_number + episode_number match
                // 2. Absolute franchise episode number match
                // 3. Direct 1-based number match (for standalone / single-season shows)
                const tmdb =
                    tmdbData?.bySeasonEp.get(
                        `${structure?.currentSeasonNumber}:${number}`
                    ) ??
                    tmdbData?.byAbs.get(mappedAbsNumber) ??
                    (episodeOffset === 0
                        ? tmdbData?.byAbs.get(number)
                        : undefined);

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
        [
            episodeCount,
            episodeMeta,
            tmdbData,
            episodeOffset,
            structure?.currentSeasonNumber,
            providerList.length,
        ]
    );

    const pushWatch = useCallback(
        (next: {
            episode?: number;
            type?: AudioType;
            provider?: string;
            autoplay?: string;
            autoadvance?: string;
            fullscreen?: string;
        }) => {
            const query = new URLSearchParams();
            query.set("episode", String(next.episode ?? episode));
            query.set("type", next.type ?? type);
            const nextProvider = next.provider ?? provider;
            if (nextProvider) query.set("provider", nextProvider);
            const shouldAuto = next.autoplay ?? (autoPlay ? "1" : undefined);
            if (shouldAuto) {
                query.set("autoplay", "1");
            }
            if (next.autoadvance === "1") {
                query.set("autoadvance", "1");
            }
            if (next.fullscreen) {
                query.set("fullscreen", next.fullscreen);
            }

            router.push(
                `/anime/${animeId}/watch?${query.toString()}`
            );
        },
        [animeId, episode, type, provider, autoPlay, router]
    );

    const goToEpisode = useCallback(
        (
            next: number,
            shouldAutoPlay?: boolean,
            shouldFullscreen?: boolean,
            isAutoAdvance?: boolean
        ) => {
            if (next < 1 || next === episode) return;
            setAutoAdvanceTransition(Boolean(isAutoAdvance));
            pushWatch({
                episode: next,
                autoplay: shouldAutoPlay || autoPlay ? "1" : undefined,
                autoadvance: isAutoAdvance ? "1" : undefined,
                fullscreen: shouldFullscreen ? "1" : undefined,
            });
        },
        [episode, autoPlay, pushWatch]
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

    const handleNextEpisode = useCallback(
        (isAutoAdvance: boolean | unknown = false, forceFullscreen?: boolean) => {
            const isAuto = isAutoAdvance === true;
            const shouldAuto = isAuto || autoPlay;
            const shouldFullscreen =
                forceFullscreen ?? (isAuto && isPlayerFullscreen());

            if (shouldFullscreen && typeof window !== "undefined") {
                try {
                    sessionStorage.setItem("animeverse_transient_fullscreen", "1");
                } catch {
                    /* ignore */
                }
            }

            if (hasNext) {
                goToEpisode(episode + 1, shouldAuto, shouldFullscreen, isAuto);
            } else if (nextSeason) {
                setAutoAdvanceTransition(isAuto);
                const query = new URLSearchParams();
                query.set("episode", "1");
                query.set("type", type);
                if (provider) query.set("provider", provider);
                if (shouldAuto) query.set("autoplay", "1");
                if (isAuto) query.set("autoadvance", "1");
                if (shouldFullscreen) query.set("fullscreen", "1");

                const targetUrl = `/anime/${encodeURIComponent(nextSeason.id)}/watch?${query.toString()}`;

                if (shouldFullscreen && typeof window !== "undefined") {
                    window.history.pushState(null, "", targetUrl);
                    setActiveAnimeId(nextSeason.id);
                    setActiveEpisode(1);
                    setUserPlaybackStarted(true);
                    return;
                }

                router.push(targetUrl);
            }
        },
        [hasNext, nextSeason, episode, type, provider, autoPlay, router, goToEpisode]
    );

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
            if (autoPlay) query.set("autoplay", "1");
            const isFs = isPlayerFullscreen();
            if (isFs) query.set("fullscreen", "1");

            const targetUrl = `/anime/${encodeURIComponent(prevSeason.id)}/watch?${query.toString()}`;

            if (isFs && typeof window !== "undefined") {
                window.history.pushState(null, "", targetUrl);
                setActiveAnimeId(prevSeason.id);
                setActiveEpisode(prevEp);
                return;
            }

            router.push(targetUrl);
        }
    }, [hasPrev, prevSeason, episode, type, provider, autoPlay, router, goToEpisode]);

    const handleSelectSeason = useCallback(
        (seasonId: string, targetEpisode = 1) => {
            const query = new URLSearchParams();
            query.set("episode", String(targetEpisode));
            query.set("type", type);
            if (provider) query.set("provider", provider);
            const isFs = isPlayerFullscreen();
            if (isFs) query.set("fullscreen", "1");

            const targetUrl = `/anime/${encodeURIComponent(seasonId)}/watch?${query.toString()}`;

            if (isFs && typeof window !== "undefined") {
                window.history.pushState(null, "", targetUrl);
                setActiveAnimeId(seasonId);
                setActiveEpisode(targetEpisode);
                setUserPlaybackStarted(true);
                return;
            }

            router.push(targetUrl);
        },
        [type, provider, router]
    );

    const posterForPlayer = anime?.banner ?? anime?.poster ?? null;
    const railThumbnail = anime?.banner ?? anime?.poster ?? null;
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

    const handlePlaybackEnded = useCallback(() => {
        flushProgress();
        if (canGoNext && autoPlayNext) {
            const wasFullscreen = isPlayerFullscreen();
            setUserPlaybackStarted(true);
            handleNextEpisode(true, wasFullscreen);
        }
    }, [canGoNext, autoPlayNext, flushProgress, handleNextEpisode]);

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
                            autoPlay={autoPlay}
                            autoAdvance={autoAdvance}
                            restoreFullscreen={restoreFullscreen}
                            onFullscreenRestored={() => setTransientFullscreen(false)}
                            onStartPlayback={() => setUserPlaybackStarted(true)}
                            onPlaybackEnded={handlePlaybackEnded}
                            autoSkip={autoSkip}
                            autoSkipPrefsLoaded={autoSkipPrefsLoaded}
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
                            autoSkip={autoSkip}
                            autoPlayNext={autoPlayNext}
                            onToggleAutoSkip={handleToggleAutoSkip}
                            onToggleAutoPlayNext={handleToggleAutoPlayNext}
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
