"use client";

import Link from "next/link";
import {
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronUp,
    Share2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import AnimeCard from "../../components/AnimeCard";
import AnimeNavbar from "../../components/AnimeNavbar";
import ProviderModal, { PROVIDERS } from "../../components/ProviderModal";
import AnimeDetailCastAndStaff from "../../components/anime-detail/AnimeDetailCastAndStaff";
import AnimeDetailEpisodesTab from "../../components/anime-detail/AnimeDetailEpisodesTab";
import AnimeDetailHero from "../../components/anime-detail/AnimeDetailHero";
import AnimeDetailRelatedMedia from "../../components/anime-detail/AnimeDetailRelatedMedia";
import AnimeDetailStats from "../../components/anime-detail/AnimeDetailStats";

import {
    buildWatchStructure,
    type Anime,
} from "../../data/anime";
import { useAnimeInteractions } from "../../hooks/useAnimeInteractions";
import { useAuthUser } from "../../lib/useAuthUser";

const EPISODE_PAGE_SIZE = 9;






export default function AnimeDetailPage() {
    const params = useParams();
    const router = useRouter();

    const id = params.id as string;

    const [anime, setAnime] = useState<Anime | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [timeLeft, setTimeLeft] = useState<number | null>(null);

    const [showProviderModal, setShowProviderModal] = useState(false);
    // Defaults to whichever provider ProviderModal lists first (its "Primary"
    // badge follows the same index), so the two never fall out of sync.
    const [selectedProvider, setSelectedProvider] =
        useState<string>(PROVIDERS[0].id);

    const [toast, setToast] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<
        "overview" | "episodes" | "characters" | "more"
    >("overview");
    const [synopsisExpanded, setSynopsisExpanded] = useState(false);
    const [visibleEpisodeCount, setVisibleEpisodeCount] =
        useState(EPISODE_PAGE_SIZE);
    const [selectedEpisode, setSelectedEpisode] = useState(1);
    const [tmdbEpisodes, setTmdbEpisodes] = useState<{
        animeId: string;
        /** TMDB metadata keyed by ABSOLUTE (franchise-wide) episode number. */
        map: Map<number, { title: string | null; thumbnail: string | null }>;
        /** Highest absolute episode number TMDB returned for the franchise. */
        total: number;
    } | null>(null);
    const { user, loading: authLoading } = useAuthUser();

    const showToast = useCallback((message: string) => {
        setToast(message);
        window.setTimeout(() => setToast(null), 2200);
    }, []);

    // Franchise season count. The detail API walks the full AniList
    // prequel/sequel chain and returns `totalSeasons`; fall back to the
    // 1-hop client calculation only if that field is missing.
    const totalSeasons = useMemo(() => {
        if (!anime) return null;
        return (
            anime.totalSeasons ??
            Math.max(1, buildWatchStructure(anime).seasons.length)
        );
    }, [anime]);

    const watchStructure = useMemo(
        () => (anime ? buildWatchStructure(anime) : null),
        [anime]
    );

    // Per-episode stills / titles come from the same TMDB endpoint the watch
    // page uses. Fetch for any episodic entry that has a title (movies have
    // no episode list); the season → absolute-number mapping is handled in
    // `detailEpisodes` below.
    const canFetchEpisodes =
        !!anime?.title &&
        watchStructure != null &&
        !watchStructure.currentIsMovie;

    useEffect(() => {
        if (!id || !canFetchEpisodes || !anime?.title) return;

        let cancelled = false;
        const query = new URLSearchParams({ title: anime.title });
        if (anime.year) query.set("year", String(anime.year));

        fetch(
            `/api/anime/${encodeURIComponent(id)}/episodes?${query.toString()}`
        )
            .then((response) => (response.ok ? response.json() : null))
            .then(
                (
                    data: {
                        episodes?: {
                            number: number;
                            title: string | null;
                            thumbnail: string | null;
                        }[];
                    } | null
                ) => {
                    if (cancelled || !data?.episodes) return;

                    const map = new Map<
                        number,
                        { title: string | null; thumbnail: string | null }
                    >();
                    let total = 0;

                    for (const entry of data.episodes) {
                        total = Math.max(total, entry.number);
                        if (!map.has(entry.number)) {
                            map.set(entry.number, {
                                title: entry.title,
                                thumbnail: entry.thumbnail,
                            });
                        }
                    }

                    setTmdbEpisodes({ animeId: id, map, total });
                }
            )
            .catch(() => {
                /* non-critical — falls back to AniList data / artwork */
            });

        return () => {
            cancelled = true;
        };
    }, [id, anime?.title, anime?.year, canFetchEpisodes]);

    const detailEpisodes = useMemo(() => {
        if (!anime || !watchStructure || watchStructure.currentIsMovie) {
            return [];
        }

        // This entry's own episode list: 1..N local numbers, sized the same
        // way the watch page sizes it. Watch links use these local numbers.
        const localCount = watchStructure.episodeCount;

        const metadata = new Map(
            anime.streamingEpisodes.map((episode) => [
                episode.number,
                episode,
            ])
        );
        const tmdb =
            tmdbEpisodes?.animeId === anime.id ? tmdbEpisodes : null;

        // AniList `streamingEpisodes` and TMDB both number episodes ABSOLUTELY
        // across the whole franchise, while this page shows one season's local
        // 1..N. Work out how many franchise episodes precede this season so the
        // two line up — but only when we can pin it with confidence, so a card
        // never shows another season's title.
        const seasons = watchStructure.seasons;
        let absoluteOffset: number | null = tmdb ? 0 : null;

        if (tmdb && seasons.length > 1) {
            const currentIndex = Math.max(
                0,
                seasons.findIndex((season) => season.isCurrent)
            );
            const sumEps = (list: typeof seasons) =>
                list.reduce(
                    (sum, season) => sum + (season.episodeCount ?? 0),
                    0
                );
            const before = sumEps(seasons.slice(0, currentIndex));
            const after = sumEps(seasons.slice(currentIndex + 1));

            if (
                currentIndex === 0 &&
                watchStructure.currentSeasonNumber <= 1
            ) {
                absoluteOffset = 0; // genuine first season
            } else if (before + localCount + after === tmdb.total) {
                absoluteOffset = before; // chain covers every season → exact
            } else if (
                after === 0 &&
                tmdb.total - localCount >= before
            ) {
                absoluteOffset = tmdb.total - localCount; // newest season = tail
            } else {
                absoluteOffset = null; // can't place it — skip TMDB
            }
        } else if (
            tmdb &&
            seasons.length <= 1 &&
            watchStructure.currentSeasonNumber > 1
        ) {
            // Titled as a later season but AniList gave us no prequel chain.
            absoluteOffset = null;
        }

        return Array.from({ length: localCount }, (_, index) => {
            const number = index + 1;
            const key = number + (absoluteOffset ?? 0);
            const entry = metadata.get(key);
            const still =
                absoluteOffset != null ? tmdb?.map.get(key) : undefined;
            const stillTitle =
                still?.title &&
                !/^episode\s+\d+$/i.test(still.title.trim())
                    ? still.title
                    : null;

            return {
                number,
                // Real title only: AniList streaming listing, then TMDB, else
                // null → the card shows "Episode N".
                title: entry?.title ?? stillTitle ?? null,
                // Episode-specific still first, then the AniList thumbnail,
                // then the anime artwork so the card never breaks.
                thumbnail:
                    still?.thumbnail ||
                    entry?.thumbnail ||
                    anime.banner ||
                    anime.poster,
            };
        });
    }, [anime, watchStructure, tmdbEpisodes]);

    const episodeTotal = detailEpisodes.length;
    const visibleEpisodes = detailEpisodes.slice(0, visibleEpisodeCount);
    const canLoadMoreEpisodes = visibleEpisodeCount < episodeTotal;
    const canShowLessEpisodes =
        visibleEpisodeCount > EPISODE_PAGE_SIZE &&
        visibleEpisodes.length > EPISODE_PAGE_SIZE;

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
        continueEpisode,
    } = useAnimeInteractions({
        anime,
        user,
        authLoading,
        onNotify: showToast,
    });

    const shareAnime = async () => {
        const url = window.location.href;

        if (navigator.share) {
            try {
                await navigator.share({
                    title: anime?.title,
                    text: anime
                        ? `Watch ${anime.title} on AnimeVerse`
                        : undefined,
                    url,
                });
                return;
            } catch {
                // user cancelled the share sheet — fall through to copy
            }
        }

        try {
            await navigator.clipboard.writeText(url);
            showToast("Link copied to clipboard");
        } catch {
            showToast("Couldn't copy the link");
        }
    };

    useEffect(() => {
        if (!id) return;

        const loadAnime = async () => {
            try {
                const response = await fetch(`/api/anime/${id}`);

                if (!response.ok) {
                    throw new Error("Failed to fetch anime");
                }

                const data: Anime = await response.json();
                setAnime(data);
            } catch (error) {
                console.error("Failed to load anime:", error);
                setError(true);
            } finally {
                setLoading(false);
            }
        };

        loadAnime();
    }, [id]);


    // Clear the countdown when the current title has no upcoming episode — the
    // same reset the airing effect used to do inline, moved to an
    // adjust-state-during-render check so it isn't a synchronous setState in an
    // effect.
    const hasAiring = Boolean(anime?.nextAiringEpisode);
    const [trackedHasAiring, setTrackedHasAiring] = useState(false);
    if (hasAiring !== trackedHasAiring) {
        setTrackedHasAiring(hasAiring);
        if (!hasAiring) setTimeLeft(null);
    }

    useEffect(() => {
        if (!anime?.nextAiringEpisode) return;

        const updateCountdown = () => {
            const remaining =
                anime.nextAiringEpisode!.airingAt -
                Math.floor(Date.now() / 1000);

            setTimeLeft(Math.max(remaining, 0));
        };

        updateCountdown();

        const interval = setInterval(updateCountdown, 1000);

        return () => clearInterval(interval);
    }, [anime]);

    const startWatching = () => {
        if (!anime) return;

        router.push(
            `/anime/${anime.id}/watch?episode=${selectedEpisode}&type=sub&provider=${encodeURIComponent(
                selectedProvider
            )}`
        );
    };

    // Same left/right scroll pattern as the Home page's <AnimeRow> catalog
    // rows — kept local since "More Like This" cards come from
    // `AnimeRecommendation` (id/title/poster/type only), not the full
    // `Anime` shape <AnimeRow> requires.
    const moreLikeThisScrollerRef = useRef<HTMLDivElement>(null);
    const scrollMoreLikeThis = (direction: "left" | "right") => {
        moreLikeThisScrollerRef.current?.scrollBy({
            left: direction === "left" ? -400 : 400,
            behavior: "smooth",
        });
    };

    if (loading) {
        return (
            <>
                {!showProviderModal && <AnimeNavbar />}

                <main className="anime-detail-page">
                    <div className="anime-detail-loading">
                        Loading anime...
                    </div>
                </main>
            </>
        );
    }

    if (error || !anime) {
        return (
            <>
                {!showProviderModal && <AnimeNavbar />}

                <main className="anime-detail-page">
                    <div className="anime-detail-error">
                        <h1>Anime not found</h1>

                        <Link href="/anime">
                            Back to Anime
                        </Link>
                    </div>
                </main>
            </>
        );
    }

    // `mainStudios` (AniList's edge-level `isMain` flag) is only populated
    // by this route's own query — prefer it for the animation studio credit
    // since it excludes producers/publishers, but fall back to the older
    // `studios` list so nothing regresses if it's ever empty.
    const displayStudios = anime.mainStudios.length
        ? anime.mainStudios
        : anime.studios;

    const isSynopsisLong = (anime.description?.length ?? 0) > 350;

    return (
        <>
            {!showProviderModal && <AnimeNavbar />}

            <main className="anime-detail-page">
                {/* HERO */}
                <AnimeDetailHero
                    anime={anime}
                    totalSeasons={totalSeasons}
                    continueEpisode={continueEpisode}
                    saved={saved}
                    savedStatus={savedStatus}
                    savedLoading={savedLoading}
                    savedPending={savedPending}
                    favorite={favorite}
                    favoriteLoading={favoriteLoading}
                    favoritePending={favoritePending}
                    onWatch={() => {
                        setSelectedEpisode(continueEpisode ?? 1);
                        setShowProviderModal(true);
                    }}
                    onToggleSaved={toggleSaved}
                    onSelectStatus={setSavedStatus}
                    onRemoveSaved={removeSaved}
                    onToggleFavorite={toggleFavorite}
                />

                {/* DETAILS CONTAINER */}
                <div className="anime-detail-page-container">
                    <section className="anime-detail-section">
                        {/* NAVIGATION TOOLBAR (SEGMENTED TABS + SHARE) */}
                        <div className="anime-detail-nav-bar">
                            <div className="anime-detail-tabs" role="tablist">
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === "overview"}
                                    className={
                                        activeTab === "overview"
                                            ? "active"
                                            : ""
                                    }
                                    onClick={() => setActiveTab("overview")}
                                >
                                    Overview
                                </button>

                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === "episodes"}
                                    className={
                                        activeTab === "episodes"
                                            ? "active"
                                            : ""
                                    }
                                    onClick={() => setActiveTab("episodes")}
                                >
                                    Episodes
                                    {episodeTotal > 0 && (
                                        <span className="anime-detail-tab-badge">
                                            {episodeTotal}
                                        </span>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === "characters"}
                                    className={
                                        activeTab === "characters"
                                            ? "active"
                                            : ""
                                    }
                                    onClick={() => setActiveTab("characters")}
                                >
                                    Characters &amp; Staff
                                </button>

                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === "more"}
                                    className={
                                        activeTab === "more" ? "active" : ""
                                    }
                                    onClick={() => setActiveTab("more")}
                                >
                                    More Like This
                                </button>
                            </div>

                            <button
                                type="button"
                                className="anime-detail-share-pill"
                                aria-label="Share this anime"
                                onClick={shareAnime}
                            >
                                <Share2 size={13} aria-hidden="true" />
                                <span>Share</span>
                            </button>
                        </div>

                        {/* EPISODES TAB */}
                        {activeTab === "episodes" && (
                            <AnimeDetailEpisodesTab
                                episodes={visibleEpisodes}
                                totalEpisodes={detailEpisodes.length}
                                canLoadMore={canLoadMoreEpisodes}
                                canShowLess={canShowLessEpisodes}
                                onSelectEpisode={(episodeNumber) => {
                                    setSelectedEpisode(episodeNumber);
                                    setShowProviderModal(true);
                                }}
                                onLoadMore={() =>
                                    setVisibleEpisodeCount((current) =>
                                        Math.min(
                                            current + EPISODE_PAGE_SIZE,
                                            episodeTotal
                                        )
                                    )
                                }
                                onShowLess={() =>
                                    setVisibleEpisodeCount((current) =>
                                        Math.max(
                                            current - EPISODE_PAGE_SIZE,
                                            EPISODE_PAGE_SIZE
                                        )
                                    )
                                }
                            />
                        )}

                        {/* CHARACTERS & STAFF TAB */}
                        {activeTab === "characters" && (
                            <div className="anime-detail-characters-tab-content">
                                <AnimeDetailCastAndStaff
                                    characters={anime.characters}
                                    staff={anime.staff}
                                />
                            </div>
                        )}

                        {/* MORE LIKE THIS TAB */}
                        {activeTab === "more" && (
                            <div className="anime-detail-body mt-6 pb-28">
                                {anime.recommendations.length > 0 ||
                                anime.relatedMedia.length > 0 ? (
                                    <>
                                        {anime.recommendations.length > 0 && (
                                            <section className="catalog-row anime-detail-more-like-this">
                                                <div className="row-heading">
                                                    <h2 className="row-title">
                                                        More Like This
                                                    </h2>

                                                    <Link
                                                        href={`/browse?genres=${encodeURIComponent(
                                                            anime.genres.join(",")
                                                        )}`}
                                                        className="row-show-all"
                                                        aria-label="Show all anime like this"
                                                    >
                                                        SHOW ALL
                                                        <ChevronRight size={12} aria-hidden="true" />
                                                    </Link>
                                                </div>

                                                <div className="row-rail">
                                                    <button
                                                        type="button"
                                                        className="row-nav row-nav-left"
                                                        onClick={() => scrollMoreLikeThis("left")}
                                                        aria-label="Scroll More Like This left"
                                                    >
                                                        <ChevronLeft size={16} />
                                                    </button>

                                                    <div
                                                        className="row-scroller"
                                                        ref={moreLikeThisScrollerRef}
                                                    >
                                                        {anime.recommendations.map((item) => (
                                                            <AnimeCard
                                                                key={item.id}
                                                                id={item.id}
                                                                title={item.title}
                                                                image={item.poster}
                                                                format={item.type ?? undefined}
                                                            />
                                                        ))}
                                                    </div>

                                                    <button
                                                        type="button"
                                                        className="row-nav row-nav-right"
                                                        onClick={() => scrollMoreLikeThis("right")}
                                                        aria-label="Scroll More Like This right"
                                                    >
                                                        <ChevronRight size={16} />
                                                    </button>
                                                </div>
                                            </section>
                                        )}

                                        <AnimeDetailRelatedMedia
                                            relatedMedia={anime.relatedMedia}
                                        />
                                    </>
                                ) : (
                                    <p className="py-12 text-center font-mono text-[13px] text-white/40">
                                        Nothing related to show yet.
                                    </p>
                                )}
                            </div>
                        )}

                        {/* OVERVIEW TAB (TWO-COLUMN CINEMATIC GRID) */}
                        {activeTab === "overview" && (
                            <div className="anime-detail-overview-grid">
                                {/* MAIN / LEFT COLUMN */}
                                <div className="anime-detail-overview-main">
                                    {/* GENRE TAGS */}
                                    {anime.genres.length > 0 && (
                                        <div className="anime-detail-genre-pills">
                                            {anime.genres.map((genre) => (
                                                <Link
                                                    key={genre}
                                                    href={`/genre/${encodeURIComponent(
                                                        genre
                                                    )}`}
                                                >
                                                    {genre}
                                                </Link>
                                            ))}
                                        </div>
                                    )}

                                    {/* SYNOPSIS CARD */}
                                    <div className="anime-detail-synopsis-card">
                                        <div className="anime-detail-section-heading">
                                            <span>SYNOPSIS</span>
                                            <h3>Storyline</h3>
                                        </div>

                                        <div
                                            className={`anime-detail-synopsis-body${
                                                !synopsisExpanded && isSynopsisLong
                                                    ? " is-collapsed"
                                                    : ""
                                            }`}
                                        >
                                            <p
                                                dangerouslySetInnerHTML={{
                                                    __html: anime.description,
                                                }}
                                            />
                                        </div>

                                        {isSynopsisLong && (
                                            <button
                                                type="button"
                                                className="anime-detail-synopsis-toggle"
                                                onClick={() =>
                                                    setSynopsisExpanded(!synopsisExpanded)
                                                }
                                            >
                                                {synopsisExpanded ? (
                                                    <>
                                                        <span>Show Less</span>
                                                        <ChevronUp size={14} aria-hidden="true" />
                                                    </>
                                                ) : (
                                                    <>
                                                        <span>Read Full Synopsis</span>
                                                        <ChevronDown size={14} aria-hidden="true" />
                                                    </>
                                                )}
                                            </button>
                                        )}
                                    </div>

                                    {/* FRANCHISE & RELATED MEDIA */}
                                    <AnimeDetailRelatedMedia
                                        relatedMedia={anime.relatedMedia}
                                    />

                                    {/* CAST & STAFF PREVIEW */}
                                    {(anime.characters.length > 0 ||
                                        anime.staff.length > 0) && (
                                        <div className="anime-detail-cast-preview-card">
                                            <div className="anime-detail-section-heading-row">
                                                <div className="anime-detail-section-heading">
                                                    <span>PEOPLE</span>
                                                    <h3>Characters &amp; Voice Actors</h3>
                                                </div>

                                                <button
                                                    type="button"
                                                    className="anime-detail-view-all-cast"
                                                    onClick={() => setActiveTab("characters")}
                                                >
                                                    <span>
                                                        View All (
                                                        {anime.characters.length +
                                                            anime.staff.length}
                                                        )
                                                    </span>
                                                    <ChevronRight size={13} aria-hidden="true" />
                                                </button>
                                            </div>

                                            <AnimeDetailCastAndStaff
                                                characters={anime.characters.slice(0, 6)}
                                                staff={[]}
                                            />
                                        </div>
                                    )}
                                </div>

                                {/* SIDEBAR / RIGHT COLUMN */}
                                <aside className="anime-detail-overview-sidebar">
                                    <AnimeDetailStats
                                        anime={anime}
                                        totalSeasons={totalSeasons}
                                        displayStudios={displayStudios}
                                        timeLeft={timeLeft}
                                    />
                                </aside>
                            </div>
                        )}
                    </section>
                </div>
            </main>

            {toast && (
                <div className="anime-detail-toast" role="status">
                    {toast}
                </div>
            )}

            {/* PROVIDER MODAL */}
            <ProviderModal
                open={showProviderModal}
                selectedProvider={selectedProvider}
                onSelect={setSelectedProvider}
                onClose={() => setShowProviderModal(false)}
                onStart={startWatching}
            />
        </>
    );
}
