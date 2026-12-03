"use client";

import { animate, utils, type JSAnimation } from "animejs";
import Link from "next/link";
import {
    Play,
    RotateCcw,
    Share2,
} from "lucide-react";
import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { useParams, useRouter } from "next/navigation";
import AnimeNavbar from "../../components/AnimeNavbar";
import ProviderModal, { PROVIDERS } from "../../components/ProviderModal";
import AnimeDetailCastAndStaff from "../../components/anime-detail/AnimeDetailCastAndStaff";
import AnimeDetailEpisodesTab from "../../components/anime-detail/AnimeDetailEpisodesTab";
import AnimeDetailHero from "../../components/anime-detail/AnimeDetailHero";
import AnimeDetailArchiveSection from "../../components/anime-detail/AnimeDetailArchiveSection";
import AnimeDetailRelatedSection from "../../components/anime-detail/AnimeDetailRelatedSection";
import AnimeDetailOverviewTab from "../../components/anime-detail/AnimeDetailOverviewTab";
import AnimeArchiveLoader from "../../components/anime-detail/AnimeArchiveLoader";

import {
    buildWatchStructure,
    type Anime,
} from "../../data/anime";
import { useAnimeInteractions } from "../../hooks/useAnimeInteractions";
import { useAuthUser } from "../../lib/useAuthUser";
import { getCachedAnime, setCachedAnime } from "../../lib/animeCache";
import { getAudioPreference } from "../../lib/playbackPreferences";

export default function AnimeDetailPage() {
    const params = useParams();
    const id = (params?.id as string) || "";

    const [prevId, setPrevId] = useState(id);
    const [anime, setAnime] = useState<Anime | null>(() => (id ? getCachedAnime(id) : null));
    const [loading, setLoading] = useState<boolean>(() => (id ? !getCachedAnime(id) : true));
    const [error, setError] = useState(false);
    const [retryCount, setRetryCount] = useState(0);

    // Synchronize route ID changes during render
    if (id !== prevId) {
        setPrevId(id);
        const cached = id ? getCachedAnime(id) : null;
        setAnime(cached);
        setLoading(!cached);
        setError(false);
    }

    const handleRetryLoad = () => {
        if (!id) return;
        setError(false);
        setLoading(true);
        setRetryCount((prev) => prev + 1);
    };

    useEffect(() => {
        if (!id) return;

        // If valid cached entry exists, it is already rendered in state
        const cached = getCachedAnime(id);
        if (cached) {
            return;
        }

        const controller = new AbortController();
        let isCurrent = true;

        const loadAnime = async () => {
            try {
                const response = await fetch(`/api/anime/${id}`, {
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new Error(`Failed to fetch anime: ${response.status}`);
                }

                const data: Anime = await response.json();

                // Validate that returned data matches requested ID
                if (!data || typeof data !== "object" || String(data.id) !== String(id)) {
                    throw new Error("Invalid anime data returned");
                }

                // Cache successfully validated response
                setCachedAnime(id, data);

                // Update UI only if this request is still for the current route ID
                if (isCurrent) {
                    setAnime(data);
                    setError(false);
                }
            } catch (err: unknown) {
                if (err instanceof Error && err.name === "AbortError") {
                    return;
                }
                if (isCurrent) {
                    console.error("Failed to load anime:", err);
                    setError(true);
                }
            } finally {
                if (isCurrent) {
                    setLoading(false);
                }
            }
        };

        loadAnime();

        return () => {
            isCurrent = false;
            controller.abort();
        };
    }, [id, retryCount]);

    if (loading) {
        return (
            <>
                <AnimeNavbar />
                <main className="anime-detail-page">
                    <AnimeArchiveLoader animeId={id} />
                </main>
            </>
        );
    }

    if (error || !anime) {
        return (
            <>
                <AnimeNavbar />
                <main className="anime-detail-page">
                    <div className="anime-detail-error-wrap">
                        <div className="anime-detail-error" role="alert">
                            <span className="anime-detail-error-eyebrow">
                                ARCHIVE INDEX // ENTRY UNAVAILABLE
                            </span>
                            <h1>Dossier Unavailable</h1>
                            <p>
                                This anime entry could not be retrieved from the archive. Check the entry ID or try loading the record again.
                            </p>
                            <div className="anime-detail-error-actions">
                                <button
                                    type="button"
                                    onClick={handleRetryLoad}
                                    className="anime-detail-error-retry"
                                >
                                    <RotateCcw size={14} aria-hidden="true" />
                                    <span>Retry Lookup</span>
                                </button>
                                <Link href="/browse" className="anime-detail-error-link">
                                    Browse Archive
                                </Link>
                                <Link href="/anime" className="anime-detail-error-link">
                                    Back to Home
                                </Link>
                            </div>
                        </div>
                    </div>
                </main>
            </>
        );
    }

    return <AnimeDetailContent key={anime.id} anime={anime} />;
}

type DetailTab = "overview" | "episodes" | "characters" | "archive" | "related";
const VALID_TABS: DetailTab[] = [
    "overview",
    "episodes",
    "characters",
    "archive",
    "related",
];

const isReducedMotion = () =>
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

function AnimeDetailContent({ anime }: { anime: Anime }) {
    const router = useRouter();
    const id = anime.id;

    const [timeLeft, setTimeLeft] = useState<number | null>(null);
    const [showProviderModal, setShowProviderModal] = useState(false);
    const [selectedProvider, setSelectedProvider] = useState<string>(PROVIDERS[0].id);
    const [toast, setToast] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<DetailTab>(() => {
        if (typeof window !== "undefined") {
            const hash = window.location.hash.replace("#", "") as DetailTab;
            if (VALID_TABS.includes(hash)) {
                return hash;
            }
        }
        return "overview";
    });
    const tabRefs = useRef<Map<DetailTab, HTMLButtonElement | null>>(new Map());
    const tabsListRef = useRef<HTMLDivElement | null>(null);
    const tabIndicatorRef = useRef<HTMLSpanElement | null>(null);
    const indicatorAnimRef = useRef<JSAnimation | null>(null);
    const hasPositionedIndicatorRef = useRef(false);
    const lastAnimatedTabRef = useRef<DetailTab | null>(null);
    const lastIndicatorRectRef = useRef<{
        x: number;
        y: number;
        width: number;
        height: number;
    } | null>(null);
    const panelRefs = useRef<Map<DetailTab, HTMLDivElement | null>>(new Map());
    const panelAnimRef = useRef<JSAnimation | null>(null);
    const animatedPanelElRef = useRef<HTMLDivElement | null>(null);
    const hasShownInitialPanelRef = useRef(false);
    const prevPanelTabRef = useRef<DetailTab | null>(null);
    const [selectedEpisode, setSelectedEpisode] = useState(1);
    const [tmdbEpisodes, setTmdbEpisodes] = useState<{
        animeId: string;
        map: Map<number, { title: string | null; thumbnail: string | null }>;
        total: number;
    } | null>(null);

    const { user, loading: authLoading } = useAuthUser();

    const showToast = useCallback((message: string) => {
        setToast(message);
        window.setTimeout(() => setToast(null), 2200);
    }, []);

    const watchStructure = useMemo(
        () => (anime ? buildWatchStructure(anime) : null),
        [anime]
    );

    const totalSeasons = useMemo(() => {
        if (!anime) return null;
        return (
            anime.totalSeasons ??
            watchStructure?.totalSeasons ??
            1
        );
    }, [anime, watchStructure]);

    const isMovie = anime.type?.toUpperCase() === "MOVIE" || (watchStructure?.currentIsMovie ?? false);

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
                /* non-critical */
            });

        return () => {
            cancelled = true;
        };
    }, [id, anime?.title, anime?.year, canFetchEpisodes]);

    const detailEpisodes = useMemo(() => {
        if (!anime || !watchStructure || watchStructure.currentIsMovie) {
            return [];
        }

        const localCount = watchStructure.episodeCount;
        const metadata = new Map(
            anime.streamingEpisodes.map((episode) => [
                episode.number,
                episode,
            ])
        );
        const tmdb =
            tmdbEpisodes?.animeId === anime.id ? tmdbEpisodes : null;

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
                absoluteOffset = 0;
            } else if (before + localCount + after === tmdb.total) {
                absoluteOffset = before;
            } else if (
                after === 0 &&
                tmdb.total - localCount >= before
            ) {
                absoluteOffset = tmdb.total - localCount;
            } else {
                absoluteOffset = null;
            }
        } else if (
            tmdb &&
            seasons.length <= 1 &&
            watchStructure.currentSeasonNumber > 1
        ) {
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
                title: entry?.title ?? stillTitle ?? null,
                thumbnail:
                    still?.thumbnail ||
                    entry?.thumbnail ||
                    anime.banner ||
                    anime.poster,
            };
        });
    }, [anime, watchStructure, tmdbEpisodes]);

    const hasEpisodes = !isMovie && detailEpisodes.length > 0;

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
        watchProgress,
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
                // fall through
            }
        }

        try {
            await navigator.clipboard.writeText(url);
            showToast("Link copied to clipboard");
        } catch {
            showToast("Couldn't copy the link");
        }
    };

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

        const preferredAudio = getAudioPreference();
        router.push(
            `/anime/${anime.id}/watch?episode=${selectedEpisode}&type=${preferredAudio}&provider=${encodeURIComponent(
                selectedProvider
            )}`
        );
    };

    const displayStudios = anime.mainStudios.length
        ? anime.mainStudios
        : anime.studios;

    // Calculate dynamic clearance for sticky navigation based on viewport and wrap state
    const getStickyNavClearance = useCallback(() => {
        if (typeof window === "undefined") return 130;
        const stickyNav = document.querySelector(".anime-detail-sticky-nav");
        const navbar = document.querySelector(".anime-navbar");
        const stickyRect = stickyNav?.getBoundingClientRect();
        const navbarRect = navbar?.getBoundingClientRect();
        const navbarHeight = navbarRect?.height ?? 44;
        const stickyHeight = stickyRect?.height ?? 67;
        const total = Math.round(navbarHeight + stickyHeight + 14);
        return Math.max(120, total);
    }, []);

    // Update shared CSS custom property whenever sticky nav dimensions change
    useEffect(() => {
        const updateOffset = () => {
            const clearance = getStickyNavClearance();
            document.documentElement.style.setProperty(
                "--anime-detail-nav-offset",
                `${clearance}px`
            );
        };

        updateOffset();

        const stickyEl = document.querySelector(".anime-detail-sticky-nav");
        if (!stickyEl) return;

        const ro = new ResizeObserver(() => {
            updateOffset();
        });
        ro.observe(stickyEl);
        window.addEventListener("resize", updateOffset);

        return () => {
            ro.disconnect();
            window.removeEventListener("resize", updateOffset);
        };
    }, [getStickyNavClearance]);

    // Switch active tab and sync URL hash without reload or scroll jump
    const selectTab = useCallback((tab: DetailTab) => {
        setActiveTab(tab);
        if (typeof window !== "undefined") {
            const nextHash = `#${tab}`;
            if (window.location.hash !== nextHash) {
                window.history.replaceState(null, "", nextHash);
            }
            // Gentle alignment if user was scrolled deep below sticky nav
            const stickyNav = document.querySelector(".anime-detail-sticky-nav");
            if (stickyNav) {
                const rect = stickyNav.getBoundingClientRect();
                if (rect.top < 60) {
                    const navbar = document.querySelector(".anime-navbar");
                    const navbarHeight = navbar?.getBoundingClientRect().height ?? 44;
                    const targetY = window.pageYOffset + rect.top - navbarHeight - 8;
                    window.scrollTo({
                        top: Math.max(0, targetY),
                        behavior: "auto",
                    });
                }
            }
        }
    }, []);

    const hasCharactersOrStaff =
        anime.characters.length > 0 || anime.staff.length > 0;

    // Measure the active tab relative to the scrollable `.anime-detail-tabs`
    // container and either snap or glide the decorative bronze pill behind it.
    const syncTabIndicator = useCallback(
        (shouldAnimate: boolean) => {
            const container = tabsListRef.current;
            const indicator = tabIndicatorRef.current;
            const activeButton = tabRefs.current.get(activeTab);
            if (!container || !indicator || !activeButton) return;

            const containerRect = container.getBoundingClientRect();
            const buttonRect = activeButton.getBoundingClientRect();
            if (buttonRect.width <= 0 || buttonRect.height <= 0) return;

            const x =
                buttonRect.left -
                containerRect.left -
                container.clientLeft +
                container.scrollLeft;
            const y =
                buttonRect.top -
                containerRect.top -
                container.clientTop +
                container.scrollTop;
            const width = buttonRect.width;
            const height = buttonRect.height;

            const prevRect = lastIndicatorRectRef.current;
            const sameGeometry =
                prevRect != null &&
                Math.abs(prevRect.x - x) < 0.5 &&
                Math.abs(prevRect.y - y) < 0.5 &&
                Math.abs(prevRect.width - width) < 0.5 &&
                Math.abs(prevRect.height - height) < 0.5;

            if (sameGeometry && hasPositionedIndicatorRef.current) {
                return;
            }

            indicatorAnimRef.current?.cancel();
            indicatorAnimRef.current = null;

            lastIndicatorRectRef.current = { x, y, width, height };
            indicator.style.top = `${y}px`;
            indicator.style.height = `${height}px`;
            indicator.style.opacity = "1";
            container.dataset.indicatorReady = "true";

            const canAnimate =
                shouldAnimate &&
                hasPositionedIndicatorRef.current &&
                !isReducedMotion();

            hasPositionedIndicatorRef.current = true;

            if (!canAnimate) {
                utils.set(indicator, { x, width });
                return;
            }

            const anim = animate(indicator, {
                x,
                width,
                duration: 220,
                ease: "out(3)",
                onComplete: () => {
                    if (indicatorAnimRef.current === anim) {
                        indicatorAnimRef.current = null;
                    }
                },
            });
            indicatorAnimRef.current = anim;
        },
        [activeTab]
    );

    // Synchronize indicator geometry before paint on mount, deep links, and tab changes
    useLayoutEffect(() => {
        const tabChanged =
            hasPositionedIndicatorRef.current &&
            lastAnimatedTabRef.current !== null &&
            lastAnimatedTabRef.current !== activeTab;

        syncTabIndicator(tabChanged);

        if (hasPositionedIndicatorRef.current) {
            lastAnimatedTabRef.current = activeTab;
        }
    }, [
        activeTab,
        hasEpisodes,
        hasCharactersOrStaff,
        detailEpisodes.length,
        anime.characters.length,
        anime.staff.length,
        syncTabIndicator,
    ]);

    // Re-sync instantly when container resizes, fonts settle, or tab widths change
    useEffect(() => {
        const container = tabsListRef.current;
        if (!container) return;

        const ro = new ResizeObserver(() => {
            syncTabIndicator(false);
        });

        ro.observe(container);
        for (const button of tabRefs.current.values()) {
            if (button) {
                ro.observe(button);
            }
        }

        const handleResize = () => {
            syncTabIndicator(false);
        };
        window.addEventListener("resize", handleResize);

        return () => {
            ro.disconnect();
            window.removeEventListener("resize", handleResize);
        };
    }, [hasEpisodes, hasCharactersOrStaff, syncTabIndicator]);

    const clearPanelAnimation = useCallback(() => {
        if (panelAnimRef.current) {
            panelAnimRef.current.cancel();
            panelAnimRef.current = null;
        }
        if (animatedPanelElRef.current) {
            animatedPanelElRef.current.style.opacity = "";
            animatedPanelElRef.current.style.transform = "";
            animatedPanelElRef.current = null;
        }
    }, []);

    // Subtle entrance on user-driven tab switches only (skip initial load,
    // deep links, and route changes; clear temporary inline styles afterwards).
    useLayoutEffect(() => {
        const panel = panelRefs.current.get(activeTab) ?? null;
        if (!panel || panel.hidden) return;

        if (!hasShownInitialPanelRef.current) {
            hasShownInitialPanelRef.current = true;
            prevPanelTabRef.current = activeTab;
            return;
        }

        if (prevPanelTabRef.current === activeTab) {
            return;
        }

        prevPanelTabRef.current = activeTab;
        clearPanelAnimation();
        panel.style.opacity = "";
        panel.style.transform = "";

        if (isReducedMotion()) {
            return;
        }

        utils.set(panel, { opacity: 0, y: 6 });
        animatedPanelElRef.current = panel;

        const anim = animate(panel, {
            opacity: [0, 1],
            y: [6, 0],
            duration: 190,
            ease: "out(3)",
            onComplete: () => {
                if (panelAnimRef.current === anim) {
                    panelAnimRef.current = null;
                    panel.style.opacity = "";
                    panel.style.transform = "";
                    if (animatedPanelElRef.current === panel) {
                        animatedPanelElRef.current = null;
                    }
                }
            },
        });
        panelAnimRef.current = anim;
    }, [activeTab, clearPanelAnimation]);

    useEffect(() => {
        if (typeof window === "undefined" || !window.matchMedia) return;
        const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
        const handleMotionChange = (e: MediaQueryListEvent) => {
            if (e.matches) {
                clearPanelAnimation();
            }
        };
        mql.addEventListener?.("change", handleMotionChange);
        return () => {
            mql.removeEventListener?.("change", handleMotionChange);
        };
    }, [clearPanelAnimation]);

    useEffect(() => {
        return () => {
            indicatorAnimRef.current?.cancel();
            indicatorAnimRef.current = null;
            clearPanelAnimation();
        };
    }, [clearPanelAnimation]);

    // Direct hash links support (e.g. /anime/16498#episodes) on mount & hashchange
    useEffect(() => {
        const handleHashChange = () => {
            const hash = window.location.hash.replace("#", "") as DetailTab;
            if (VALID_TABS.includes(hash)) {
                if (hash === "episodes" && !hasEpisodes) {
                    setActiveTab("overview");
                } else if (hash === "characters" && !hasCharactersOrStaff) {
                    setActiveTab("overview");
                } else {
                    setActiveTab(hash);
                }
            }
        };

        handleHashChange();
        window.addEventListener("hashchange", handleHashChange);
        return () => {
            window.removeEventListener("hashchange", handleHashChange);
        };
    }, [hasEpisodes, hasCharactersOrStaff]);

    // Keyboard navigation on tablist (ArrowLeft, ArrowRight, Home, End)
    const handleTabKeyDown = (
        e: React.KeyboardEvent<HTMLButtonElement>,
        currentTab: DetailTab
    ) => {
        const availableTabs = [
            "overview",
            hasEpisodes ? "episodes" : null,
            anime.characters.length > 0 || anime.staff.length > 0
                ? "characters"
                : null,
            "archive",
            "related",
        ].filter(Boolean) as DetailTab[];

        const currentIndex = availableTabs.indexOf(currentTab);
        if (currentIndex === -1) return;

        let targetTab: DetailTab | null = null;
        if (e.key === "ArrowRight") {
            e.preventDefault();
            targetTab = availableTabs[(currentIndex + 1) % availableTabs.length];
        } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            targetTab =
                availableTabs[
                    (currentIndex - 1 + availableTabs.length) %
                        availableTabs.length
                ];
        } else if (e.key === "Home") {
            e.preventDefault();
            targetTab = availableTabs[0];
        } else if (e.key === "End") {
            e.preventDefault();
            targetTab = availableTabs[availableTabs.length - 1];
        }

        if (targetTab) {
            selectTab(targetTab);
            tabRefs.current.get(targetTab)?.focus();
        }
    };

    // Format continue watching progress
    const progressPercent = useMemo(() => {
        if (!watchProgress || !watchProgress.duration || !watchProgress.currentTime) {
            return null;
        }
        return Math.min(100, Math.round((watchProgress.currentTime / watchProgress.duration) * 100));
    }, [watchProgress]);

    const formatSeconds = (sec: number | null) => {
        if (!sec) return "";
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${m}:${String(s).padStart(2, "0")}`;
    };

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
                    {/* CONTINUE WATCHING STRIP (Rendered when meaningful watch progress exists) */}
                    {continueEpisode && (
                        <div className="anime-continue-strip">
                            <div className="anime-continue-left">
                                <div className="anime-continue-badge">
                                    <RotateCcw size={13} className="text-[#c29b68]" />
                                    <span>CONTINUE WATCHING</span>
                                </div>
                                <div className="anime-continue-text">
                                    <strong>
                                        {isMovie ? "Resume Feature Film" : `Episode ${continueEpisode}`}
                                    </strong>
                                    {watchProgress?.currentTime && watchProgress?.duration && (
                                        <span className="anime-continue-time">
                                            {formatSeconds(watchProgress.currentTime)} / {formatSeconds(watchProgress.duration)}
                                            {progressPercent !== null && ` (${progressPercent}%)`}
                                        </span>
                                    )}
                                </div>
                                {progressPercent !== null && (
                                    <div className="anime-continue-bar-wrap">
                                        <div
                                            className="anime-continue-bar-fill"
                                            style={{ width: `${progressPercent}%` }}
                                        />
                                    </div>
                                )}
                            </div>

                            <button
                                type="button"
                                className="anime-continue-btn"
                                onClick={() => {
                                    setSelectedEpisode(continueEpisode);
                                    setShowProviderModal(true);
                                }}
                            >
                                <Play size={14} fill="currentColor" />
                                <span>Resume</span>
                            </button>
                        </div>
                    )}

                    {/* STICKY IN-PAGE SECTION NAVIGATION */}
                    <nav className="anime-detail-sticky-nav" aria-label="Section navigation">
                        <div className="anime-detail-nav-bar">
                            <div
                                ref={tabsListRef}
                                className="anime-detail-tabs"
                                role="tablist"
                                aria-label="Anime Dossier Sections"
                            >
                                <span
                                    ref={tabIndicatorRef}
                                    className="anime-detail-tab-indicator"
                                    aria-hidden="true"
                                />
                                <button
                                    type="button"
                                    role="tab"
                                    id="tab-overview"
                                    aria-selected={activeTab === "overview"}
                                    aria-controls="panel-overview"
                                    tabIndex={activeTab === "overview" ? 0 : -1}
                                    className={activeTab === "overview" ? "active" : ""}
                                    ref={(el) => {
                                        tabRefs.current.set("overview", el);
                                    }}
                                    onClick={() => selectTab("overview")}
                                    onKeyDown={(e) => handleTabKeyDown(e, "overview")}
                                >
                                    Overview
                                </button>

                                {hasEpisodes && (
                                    <button
                                        type="button"
                                        role="tab"
                                        id="tab-episodes"
                                        aria-selected={activeTab === "episodes"}
                                        aria-controls="panel-episodes"
                                        tabIndex={activeTab === "episodes" ? 0 : -1}
                                        className={activeTab === "episodes" ? "active" : ""}
                                        ref={(el) => {
                                            tabRefs.current.set("episodes", el);
                                        }}
                                        onClick={() => selectTab("episodes")}
                                        onKeyDown={(e) => handleTabKeyDown(e, "episodes")}
                                    >
                                        Episodes
                                        <span className="anime-detail-tab-badge">
                                            {detailEpisodes.length}
                                        </span>
                                    </button>
                                )}

                                {(anime.characters.length > 0 || anime.staff.length > 0) && (
                                    <button
                                        type="button"
                                        role="tab"
                                        id="tab-characters"
                                        aria-selected={activeTab === "characters"}
                                        aria-controls="panel-characters"
                                        tabIndex={activeTab === "characters" ? 0 : -1}
                                        className={activeTab === "characters" ? "active" : ""}
                                        ref={(el) => {
                                            tabRefs.current.set("characters", el);
                                        }}
                                        onClick={() => selectTab("characters")}
                                        onKeyDown={(e) => handleTabKeyDown(e, "characters")}
                                    >
                                        Characters &amp; Staff
                                        <span className="anime-detail-tab-badge">
                                            {anime.characters.length + anime.staff.length}
                                        </span>
                                    </button>
                                )}

                                <button
                                    type="button"
                                    role="tab"
                                    id="tab-archive"
                                    aria-selected={activeTab === "archive"}
                                    aria-controls="panel-archive"
                                    tabIndex={activeTab === "archive" ? 0 : -1}
                                    className={activeTab === "archive" ? "active" : ""}
                                    ref={(el) => {
                                        tabRefs.current.set("archive", el);
                                    }}
                                    onClick={() => selectTab("archive")}
                                    onKeyDown={(e) => handleTabKeyDown(e, "archive")}
                                >
                                    Archive
                                </button>

                                <button
                                    type="button"
                                    role="tab"
                                    id="tab-related"
                                    aria-selected={activeTab === "related"}
                                    aria-controls="panel-related"
                                    tabIndex={activeTab === "related" ? 0 : -1}
                                    className={activeTab === "related" ? "active" : ""}
                                    ref={(el) => {
                                        tabRefs.current.set("related", el);
                                    }}
                                    onClick={() => selectTab("related")}
                                    onKeyDown={(e) => handleTabKeyDown(e, "related")}
                                >
                                    Related Anime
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
                    </nav>

                    {/* TAB PANEL 1: OVERVIEW */}
                    <div
                        role="tabpanel"
                        id="panel-overview"
                        aria-labelledby="tab-overview"
                        tabIndex={0}
                        hidden={activeTab !== "overview"}
                        className="anime-detail-tabpanel"
                        ref={(el) => {
                            panelRefs.current.set("overview", el);
                        }}
                    >
                        <AnimeDetailOverviewTab
                            anime={anime}
                            watchStructure={watchStructure}
                            totalSeasons={totalSeasons}
                            displayStudios={displayStudios}
                            timeLeft={timeLeft}
                        />
                    </div>

                    {/* TAB PANEL 2: EPISODE EXPLORER (Omitted for feature movies) */}
                    {hasEpisodes && (
                        <div
                            role="tabpanel"
                            id="panel-episodes"
                            aria-labelledby="tab-episodes"
                            tabIndex={0}
                            hidden={activeTab !== "episodes"}
                            className="anime-detail-tabpanel"
                            ref={(el) => {
                                panelRefs.current.set("episodes", el);
                            }}
                        >
                            <div className="anime-detail-dossier-section">
                                <div className="anime-detail-section-heading">
                                    <span>CHRONICLE</span>
                                    <h2>Episode Archive</h2>
                                </div>

                                <AnimeDetailEpisodesTab
                                    episodes={detailEpisodes}
                                    totalEpisodes={detailEpisodes.length}
                                    currentEpisode={continueEpisode}
                                    seasons={watchStructure?.seasons}
                                    onSelectEpisode={(episodeNumber) => {
                                        setSelectedEpisode(episodeNumber);
                                        setShowProviderModal(true);
                                    }}
                                    onSelectSeason={(seasonId) => {
                                        router.push(`/anime/${seasonId}#episodes`);
                                    }}
                                />
                            </div>
                        </div>
                    )}

                    {/* TAB PANEL 3: FULL CHARACTERS & CREW */}
                    {(anime.characters.length > 0 || anime.staff.length > 0) && (
                        <div
                            role="tabpanel"
                            id="panel-characters"
                            aria-labelledby="tab-characters"
                            tabIndex={0}
                            hidden={activeTab !== "characters"}
                            className="anime-detail-tabpanel"
                            ref={(el) => {
                                panelRefs.current.set("characters", el);
                            }}
                        >
                            <div className="anime-detail-dossier-section">
                                <div className="anime-detail-section-heading">
                                    <span>PERSONNEL &amp; VOICES</span>
                                    <h2>Characters &amp; Production Crew</h2>
                                </div>

                                <AnimeDetailCastAndStaff
                                    characters={anime.characters}
                                    staff={anime.staff}
                                />
                            </div>
                        </div>
                    )}

                    {/* TAB PANEL 4: CANONICAL ARCHIVE CHRONOLOGY */}
                    <div
                        role="tabpanel"
                        id="panel-archive"
                        aria-labelledby="tab-archive"
                        tabIndex={0}
                        hidden={activeTab !== "archive"}
                        className="anime-detail-tabpanel"
                        ref={(el) => {
                            panelRefs.current.set("archive", el);
                        }}
                    >
                        <AnimeDetailArchiveSection
                            anime={anime}
                            seasons={watchStructure?.seasons || []}
                            relatedMedia={anime.relatedMedia}
                        />
                    </div>

                    {/* TAB PANEL 5: RELATED ANIME & RECOMMENDATIONS */}
                    <div
                        role="tabpanel"
                        id="panel-related"
                        aria-labelledby="tab-related"
                        tabIndex={0}
                        hidden={activeTab !== "related"}
                        className="anime-detail-tabpanel"
                        ref={(el) => {
                            panelRefs.current.set("related", el);
                        }}
                    >
                        <AnimeDetailRelatedSection
                            anime={anime}
                            relatedMedia={anime.relatedMedia}
                            recommendations={anime.recommendations}
                        />
                    </div>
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
