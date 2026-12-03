"use client";

import { ChevronLeft, ChevronRight, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import AnimeCard from "../components/AnimeCard";
import AnimeNavbar from "../components/AnimeNavbar";
import BrowseCollectionsRail from "../components/browse/BrowseCollectionsRail";
import BrowseFeaturedShelf from "../components/browse/BrowseFeaturedShelf";
import BrowseMasthead from "../components/browse/BrowseMasthead";
import BrowseMobileFilterSheet, {
    type MobileFilterDraft,
} from "../components/browse/BrowseMobileFilterSheet";
import { useHorizontalRail } from "../components/browse/useHorizontalRail";
import { AnimeGridSkeleton } from "../components/ui/AnimeSkeletons";
import { AnimeVerseLoader } from "../components/ui/AnimeVerseLoader";
import FilterDropdown, { type FilterOption } from "../components/FilterDropdown";
import GenreFilter from "../components/GenreFilter";
import { GENRES, resolveGenre } from "../data/genres";
import {
    BROWSE_SORT_OPTIONS,
    getAnimeCollection,
    resolveBrowseSort,
    type AnimeCollectionSlug,
} from "../data/collections";
import {
    buildBrowseCacheKey,
    fetchBrowseCached,
    getCachedBrowse,
    type BrowsePaginationMeta,
} from "../lib/browseCache";
import type { Anime } from "../data/anime";

const PER_PAGE = 24;
const FORMATS = ["TV", "TV_SHORT", "MOVIE", "SPECIAL", "OVA", "ONA"];
const STATUSES = ["RELEASING", "FINISHED", "NOT_YET_RELEASED", "CANCELLED", "HIATUS"];
const SEASONS = ["WINTER", "SPRING", "SUMMER", "FALL"];
const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: CURRENT_YEAR - 1979 }, (_, index) => String(CURRENT_YEAR - index));

const SORT_OPTIONS: FilterOption[] = BROWSE_SORT_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
}));
const STATUS_OPTIONS: FilterOption[] = [
    { value: "", label: "All Statuses" },
    ...STATUSES.map((value) => ({ value, label: labelFor(value) })),
];
const SEASON_OPTIONS: FilterOption[] = [
    { value: "", label: "All Seasons" },
    ...SEASONS.map((value) => ({ value, label: labelFor(value) })),
];
const YEAR_OPTIONS: FilterOption[] = [
    { value: "", label: "All Years" },
    ...YEARS.map((value) => ({ value, label: value })),
];

type BrowseState = {
    anime: Anime[];
    pagination: BrowsePaginationMeta | null;
    loading: boolean;
    error: boolean;
    errorMessage?: string;
    rateLimited: boolean;
    retryAfter: number | null;
};

const EMPTY_STATE: BrowseState = {
    anime: [],
    pagination: null,
    loading: true,
    error: false,
    rateLimited: false,
    retryAfter: null,
};

type SearchParamsLike = {
    get(name: string): string | null;
    getAll(name: string): string[];
};

function parsePage(value: string | null): number {
    const page = Number(value || "1");
    return Number.isInteger(page) && page > 0 ? page : 1;
}

function selectedGenresFromParams(searchParams: SearchParamsLike): string[] {
    const values = searchParams.get("genres")?.split(",") ?? searchParams.getAll("genre");
    return values
        .map((value) => resolveGenre(value))
        .filter((value): value is string => value !== null);
}

function labelFor(value: string): string {
    return value.replaceAll("_", " ");
}

function BrowseContent() {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const page = parsePage(searchParams.get("page"));
    const genresQuery = searchParams.get("genres") ?? "";
    const legacyGenreQuery = searchParams.get("genre") ?? "";
    const selectedGenres = useMemo(
        () => selectedGenresFromParams(searchParams),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [genresQuery, legacyGenreQuery]
    );
    const format = searchParams.get("format") ?? "";
    const status = searchParams.get("status") ?? "";
    const season = searchParams.get("season") ?? "";
    const seasonYear = searchParams.get("seasonYear") ?? "";
    const urlSearch = searchParams.get("search") ?? "";
    const explicitSort = resolveBrowseSort(searchParams.get("sort"));
    const collectionSlug = searchParams.get("collection") ?? "";
    const collection = getAnimeCollection(collectionSlug);
    const activeCollectionSlug = collection ? collection.slug : "";
    const effectiveSort = explicitSort ?? collection?.sort ?? "POPULARITY_DESC";
    // Dedicated 18+ entry point (see AnimeCategories) — never inferred from
    // any other filter, only ever this exact param.
    const isAdult = searchParams.get("adult") === "true";

    const requestKey = buildBrowseCacheKey({
        page,
        perPage: PER_PAGE,
        genres: selectedGenres,
        format,
        status,
        season,
        seasonYear,
        search: urlSearch,
        sort: explicitSort ?? "",
        collection: activeCollectionSlug,
        isAdult,
    });

    const [state, setState] = useState<BrowseState>(() => {
        const cached = getCachedBrowse(requestKey);
        if (cached) {
            return {
                anime: cached.anime,
                pagination: cached.pagination,
                loading: false,
                error: false,
                rateLimited: false,
                retryAfter: null,
            };
        }
        return EMPTY_STATE;
    });
    const [trackedRequestKey, setTrackedRequestKey] = useState(requestKey);
    const [retryCount, setRetryCount] = useState(0);
    const [countdown, setCountdown] = useState<number | null>(null);

    const catalogRef = useRef<HTMLElement>(null);
    const pendingScrollToCatalogRef = useRef(false);
    const filtersTriggerRef = useRef<HTMLButtonElement>(null);
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

    // Only one of the Sort/Status/Season/Year dropdowns is open at a time.
    const [openDropdown, setOpenDropdown] = useState<
        "sort" | "mobile-sort" | "status" | "season" | "year" | null
    >(null);

    if (requestKey !== trackedRequestKey) {
        setTrackedRequestKey(requestKey);
        const cached = getCachedBrowse(requestKey);
        if (cached) {
            setState({
                anime: cached.anime,
                pagination: cached.pagination,
                loading: false,
                error: false,
                rateLimited: false,
                retryAfter: null,
            });
        } else {
            setState({
                anime: [],
                pagination: null,
                loading: true,
                error: false,
                rateLimited: false,
                retryAfter: null,
            });
        }
        setCountdown(null);
        setRetryCount(0);
    }

    useEffect(() => {
        if (countdown === null || countdown <= 0) return;

        const timer = setInterval(() => {
            setCountdown((prev) => {
                if (prev === null || prev <= 1) {
                    clearInterval(timer);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, [countdown]);

    const handleRetry = () => {
        setCountdown(null);
        setState((previous) => ({
            ...previous,
            loading: true,
            error: false,
            rateLimited: false,
            retryAfter: null,
        }));
        setRetryCount((prev) => prev + 1);
    };

    // Free-text search. Debounced into the `?search=` param so it composes with
    // the existing filters — `/api/anime/browse` already accepts `search`
    // alongside genre/format/status/season/year.
    const [searchInput, setSearchInput] = useState(urlSearch);
    const [seenUrlSearch, setSeenUrlSearch] = useState(urlSearch);
    if (urlSearch !== seenUrlSearch) {
        // URL changed from outside our debounce (back/forward, Clear) — reseed.
        setSeenUrlSearch(urlSearch);
        setSearchInput(urlSearch);
    }

    useEffect(() => {
        const trimmed = searchInput.trim();
        if (trimmed === urlSearch) return;

        const id = window.setTimeout(() => {
            setSeenUrlSearch(trimmed);
            const next = new URLSearchParams(searchParams.toString());
            if (trimmed) next.set("search", trimmed);
            else next.delete("search");
            next.delete("page");
            const qs = next.toString();
            router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
        }, 280);

        return () => window.clearTimeout(id);
    }, [searchInput, urlSearch, searchParams, pathname, router]);

    useEffect(() => {
        const cached = retryCount === 0 ? getCachedBrowse(requestKey) : null;
        if (cached) {
            return;
        }

        let cancelled = false;
        const controller = new AbortController();
        const params = new URLSearchParams({
            page: String(page),
            perPage: String(PER_PAGE),
        });

        selectedGenres.forEach((genre) => params.append("genre", genre));
        if (format) params.set("format", format);
        if (status) params.set("status", status);
        if (season) params.set("season", season);
        if (seasonYear) params.set("seasonYear", seasonYear);
        if (urlSearch) params.set("search", urlSearch);
        if (explicitSort) params.set("sort", explicitSort);
        if (activeCollectionSlug) params.set("collection", activeCollectionSlug);
        if (isAdult) params.set("adult", "true");

        fetchBrowseCached(requestKey, `/api/anime/browse?${params.toString()}`, {
            signal: controller.signal,
            bypassCache: retryCount > 0,
        })
            .then((result) => {
                if (cancelled) return;

                if (!result.ok) {
                    if (result.rateLimited) {
                        setCountdown(result.retryAfter ?? 60);
                        setState((previous) => ({
                            ...previous,
                            loading: false,
                            error: false,
                            rateLimited: true,
                            retryAfter: result.retryAfter,
                            errorMessage: result.errorMessage,
                        }));
                        return;
                    }

                    if (process.env.NODE_ENV !== "production") {
                        console.error("Browse request failed:", result.errorMessage);
                    }
                    setState((previous) => ({
                        ...previous,
                        loading: false,
                        error: true,
                        rateLimited: false,
                        errorMessage: result.errorMessage,
                    }));
                    return;
                }

                setState({
                    anime: result.data.anime,
                    pagination: result.data.pagination,
                    loading: false,
                    error: false,
                    rateLimited: false,
                    retryAfter: null,
                });
                setCountdown(null);
            })
            .catch((error: unknown) => {
                if (
                    cancelled ||
                    controller.signal.aborted ||
                    (error instanceof DOMException && error.name === "AbortError")
                ) {
                    return;
                }
                if (process.env.NODE_ENV !== "production") {
                    console.error("Failed to load browse results:", error);
                }
                setState((previous) => ({
                    ...previous,
                    loading: false,
                    error: true,
                    rateLimited: false,
                }));
            });

        return () => {
            cancelled = true;
            controller.abort();
        };
    }, [requestKey, retryCount, page, selectedGenres, format, status, season, seasonYear, urlSearch, explicitSort, activeCollectionSlug, isAdult]);

    // Collection and explicit filters compose seamlessly: compatible filters add
    // constraints alongside an active collection rather than erasing it, while
    // explicit `status` or `sort` overrides the collection's defaults.
    const updateParams = (
        updates: Record<string, string | null>,
        { scroll = false }: { scroll?: boolean } = {}
    ) => {
        const next = new URLSearchParams(searchParams.toString());
        Object.entries(updates).forEach(([key, value]) => {
            if (value) next.set(key, value);
            else next.delete(key);
        });
        const qs = next.toString();
        router.push(qs ? `${pathname}?${qs}` : pathname, { scroll });
    };

    const handleSortChange = (nextSort: string) => {
        const baselineSort = collection?.sort ?? "POPULARITY_DESC";
        updateParams({
            sort: nextSort && nextSort !== baselineSort ? nextSort : null,
            page: null,
        });
    };

    const applyGenres = (genres: string[]) => {
        updateParams({ genres: genres.length ? genres.join(",") : null, page: null });
    };

    const clearFilters = () => {
        router.push(isAdult ? `${pathname}?adult=true` : pathname, { scroll: false });
    };

    const changePage = (nextPage: number) => {
        pendingScrollToCatalogRef.current = true;
        updateParams(
            { page: nextPage > 1 ? String(nextPage) : null },
            { scroll: false }
        );
    };

    useEffect(() => {
        if (!pendingScrollToCatalogRef.current || state.loading) return;
        pendingScrollToCatalogRef.current = false;
        if (typeof window === "undefined") return;
        const prefersReducedMotion = Boolean(
            window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        );
        if (catalogRef.current) {
            catalogRef.current.scrollIntoView({
                behavior: prefersReducedMotion ? "auto" : "smooth",
                block: "start",
            });
        } else {
            window.scrollTo({
                top: 0,
                behavior: prefersReducedMotion ? "auto" : "smooth",
            });
        }
    }, [page, state.loading]);

    const handleSelectCollection = (slug: AnimeCollectionSlug | "") => {
        updateParams({
            collection: slug || null,
            page: null,
        });
    };

    const handleClearSearch = () => {
        setSearchInput("");
        setSeenUrlSearch("");
        updateParams({ search: null, page: null });
    };

    const hasFilters =
        selectedGenres.length > 0 ||
        Boolean(
            format ||
                status ||
                season ||
                seasonYear ||
                urlSearch ||
                explicitSort ||
                activeCollectionSlug
        );

    const hasRestrictiveFilters =
        selectedGenres.length > 0 ||
        Boolean(
            format ||
                status ||
                season ||
                seasonYear ||
                urlSearch ||
                explicitSort
        );

    const activeSortOption = SORT_OPTIONS.find((opt) => opt.value === explicitSort);
    const activeChips: { key: string; label: string; onRemove: () => void }[] = [
        ...(collection ? [{ key: "collection", label: `Collection: ${collection.label}`, onRemove: () => updateParams({ collection: null, page: null }) }] : []),
        ...(urlSearch ? [{ key: "search", label: `Search: "${urlSearch}"`, onRemove: handleClearSearch }] : []),
        ...(explicitSort && activeSortOption ? [{ key: "sort", label: `Sort: ${activeSortOption.label}`, onRemove: () => updateParams({ sort: null, page: null }) }] : []),
        ...(status ? [{ key: "status", label: `Status: ${labelFor(status)}`, onRemove: () => updateParams({ status: null, page: null }) }] : []),
        ...(season ? [{ key: "season", label: `Season: ${labelFor(season)}`, onRemove: () => updateParams({ season: null, page: null }) }] : []),
        ...(seasonYear ? [{ key: "seasonYear", label: `Year: ${seasonYear}`, onRemove: () => updateParams({ seasonYear: null, page: null }) }] : []),
        ...selectedGenres.map((genre) => ({
            key: `genre:${genre}`,
            label: `Genre: ${genre}`,
            onRemove: () => applyGenres(selectedGenres.filter((item) => item !== genre)),
        })),
    ];

    const pagination = state.pagination;
    const exactTotal =
        pagination?.totalIsExact && typeof pagination.exactTotal === "number"
            ? pagination.exactTotal
            : null;
    const totalPagesExact =
        exactTotal !== null
            ? Math.max(1, Math.ceil(exactTotal / PER_PAGE))
            : null;
    const pageFraction = totalPagesExact !== null
        ? `${String(page).padStart(2, "0")} / ${String(totalPagesExact).padStart(2, "0")}`
        : `PAGE ${String(page).padStart(2, "0")}`;

    const loadedThrough = (page - 1) * PER_PAGE + state.anime.length;
    const resultCountLabel = state.loading
        ? "LOADING..."
        : state.rateLimited
          ? countdown !== null && countdown > 0
              ? `RATE LIMITED · RETRY IN ${countdown}S`
              : "RATE LIMITED · RETRY READY"
          : state.error
            ? "BROWSE UNAVAILABLE"
            : exactTotal !== null
              ? `${exactTotal.toLocaleString()} ANIME`
              : pagination?.totalIsCapped
                ? `${loadedThrough.toLocaleString()}+ ANIME`
                : state.anime.length === 0 && page > 1
                  ? `NO RESULTS ON PAGE ${page}`
                  : `${loadedThrough.toLocaleString()} ANIME`;

    const applyMobileFilters = (draft: MobileFilterDraft) => {
        updateParams({
            status: draft.status || null,
            season: draft.season || null,
            seasonYear: draft.seasonYear || null,
            genres: draft.genres.length ? draft.genres.join(",") : null,
            page: null,
        });
    };

    const mobileFilterCount =
        selectedGenres.length +
        (status ? 1 : 0) +
        (season ? 1 : 0) +
        (seasonYear ? 1 : 0);

    const {
        trackRef: formatTrackRef,
        canScrollLeft: formatCanScrollLeft,
        canScrollRight: formatCanScrollRight,
        handleRailKeyDown: handleFormatRailKeyDown,
    } = useHorizontalRail(format || "ALL");

    const showFeaturedShelf =
        !isAdult &&
        page === 1 &&
        !state.loading &&
        !state.error &&
        !state.rateLimited &&
        !hasRestrictiveFilters &&
        state.anime.length >= 5;

    const catalogContextParts: string[] = [];
    if (collection) catalogContextParts.push(collection.label);
    else if (isAdult) catalogContextParts.push("18+ Archive");
    else catalogContextParts.push("Full Archive");
    if (format) catalogContextParts.push(labelFor(format));
    if (urlSearch) catalogContextParts.push(`Query: "${urlSearch}"`);
    const catalogContextLabel = catalogContextParts.join(" · ");

    return (
        <>
            <AnimeNavbar />
            <main className="anime-browse-page browse-discovery-page">
                <BrowseMasthead
                    isAdult={isAdult}
                    activeCollection={collection}
                    resultLabel={resultCountLabel}
                    pageLabel={pageFraction}
                />

                <BrowseCollectionsRail
                    activeSlug={activeCollectionSlug}
                    onSelectCollection={handleSelectCollection}
                />

                {showFeaturedShelf && (
                    <BrowseFeaturedShelf
                        anime={state.anime}
                        activeCollection={collection}
                    />
                )}

                <section
                    className="browse-toolbar-shell"
                    aria-label="Discovery toolbar and filters"
                >
                    <div className="browse-toolbar-top">
                        <div className="browse-search">
                            <Search size={15} aria-hidden="true" />
                            <input
                                type="text"
                                className="font-mono"
                                value={searchInput}
                                onChange={(event) => setSearchInput(event.target.value)}
                                placeholder="Search archive by title..."
                                aria-label="Search anime catalog"
                                autoComplete="off"
                                spellCheck={false}
                            />
                            {searchInput.length > 0 && (
                                <button
                                    type="button"
                                    className="browse-search-clear"
                                    onClick={handleClearSearch}
                                    aria-label="Clear search query"
                                >
                                    <X size={14} aria-hidden="true" />
                                </button>
                            )}
                        </div>

                        <div className="browse-toolbar-summary">
                            <span className="browse-toolbar-count">
                                {resultCountLabel}
                            </span>
                            {hasFilters && (
                                <button
                                    type="button"
                                    className="browse-discovery-clear font-mono"
                                    onClick={clearFilters}
                                >
                                    <RotateCcw size={13} aria-hidden="true" />
                                    <span>CLEAR ALL</span>
                                </button>
                            )}
                        </div>
                    </div>

                    <div
                        className="browse-format-rail"
                        data-fade-left={formatCanScrollLeft ? "true" : "false"}
                        data-fade-right={formatCanScrollRight ? "true" : "false"}
                    >
                        <nav
                            ref={formatTrackRef}
                            className="browse-format-tabs"
                            aria-label="Format"
                            onKeyDown={handleFormatRailKeyDown}
                        >
                            <button
                                type="button"
                                className={`font-mono${format ? "" : " active"}`}
                                aria-pressed={!format}
                                onClick={() => updateParams({ format: null, page: null })}
                            >
                                All Formats
                            </button>
                            {FORMATS.map((value) => (
                                <button
                                    key={value}
                                    type="button"
                                    className={`font-mono${format === value ? " active" : ""}`}
                                    aria-pressed={format === value}
                                    onClick={() => updateParams({ format: value, page: null })}
                                >
                                    {labelFor(value)}
                                </button>
                            ))}
                        </nav>
                    </div>

                    {/* MOBILE COMPACT UTILITY ROW (<768px) */}
                    <div className="browse-mobile-utility">
                        <FilterDropdown
                            label="SORT"
                            value={effectiveSort}
                            options={SORT_OPTIONS}
                            onChange={handleSortChange}
                            isOpen={openDropdown === "mobile-sort"}
                            onOpenChange={(open) => setOpenDropdown(open ? "mobile-sort" : null)}
                        />

                        <button
                            ref={filtersTriggerRef}
                            type="button"
                            className={`browse-mobile-filters-btn font-mono${mobileFilterCount > 0 ? " has-active" : ""}`}
                            aria-haspopup="dialog"
                            aria-expanded={mobileFiltersOpen}
                            onClick={() => {
                                setOpenDropdown(null);
                                setMobileFiltersOpen(true);
                            }}
                        >
                            <SlidersHorizontal size={14} aria-hidden="true" />
                            <span>
                                Filters{mobileFilterCount > 0 ? ` (${mobileFilterCount})` : ""}
                            </span>
                        </button>

                        {hasFilters && (
                            <button
                                type="button"
                                className="browse-mobile-clear-btn font-mono"
                                onClick={clearFilters}
                                aria-label="Clear all filters"
                            >
                                <RotateCcw size={14} aria-hidden="true" />
                            </button>
                        )}
                    </div>

                    <div className="browse-discovery-controls" aria-label="Anime filters">
                        <FilterDropdown
                            label="SORT"
                            value={effectiveSort}
                            options={SORT_OPTIONS}
                            onChange={handleSortChange}
                            isOpen={openDropdown === "sort"}
                            onOpenChange={(open) => setOpenDropdown(open ? "sort" : null)}
                        />
                        <FilterDropdown
                            label="STATUS"
                            value={status}
                            options={STATUS_OPTIONS}
                            onChange={(value) => updateParams({ status: value || null, page: null })}
                            isOpen={openDropdown === "status"}
                            onOpenChange={(open) => setOpenDropdown(open ? "status" : null)}
                        />
                        <FilterDropdown
                            label="SEASON"
                            value={season}
                            options={SEASON_OPTIONS}
                            onChange={(value) => updateParams({ season: value || null, page: null })}
                            isOpen={openDropdown === "season"}
                            onOpenChange={(open) => setOpenDropdown(open ? "season" : null)}
                        />
                        <FilterDropdown
                            label="YEAR"
                            value={seasonYear}
                            options={YEAR_OPTIONS}
                            onChange={(value) => updateParams({ seasonYear: value || null, page: null })}
                            isOpen={openDropdown === "year"}
                            onOpenChange={(open) => setOpenDropdown(open ? "year" : null)}
                        />
                        <GenreFilter
                            allGenres={GENRES}
                            selected={selectedGenres}
                            onApply={applyGenres}
                            autoApply
                            triggerLabel="Genres"
                            showSelectedBadge
                        />
                    </div>

                    {activeChips.length > 0 && (
                        <div className="browse-active-filters" aria-label="Active filters">
                            {activeChips.map((chip) => (
                                <span key={chip.key} className="browse-active-filter">
                                    {chip.label}
                                    <button type="button" onClick={chip.onRemove} aria-label={`Remove ${chip.label}`}>×</button>
                                </span>
                            ))}
                        </div>
                    )}
                </section>

                <section
                    id="catalog-results"
                    ref={catalogRef}
                    className="browse-catalog-section"
                    aria-label="Catalog Results"
                >
                    <div className="browse-section-head browse-catalog-head">
                        <div className="browse-section-titles">
                            <span className="browse-section-eyebrow">
                                CANONICAL INDEX
                            </span>
                            <h2>Catalog Results</h2>
                        </div>
                        <span className="browse-catalog-context">
                            {catalogContextLabel}
                        </span>
                    </div>

                    <div className="anime-browse-meta">
                        <span>
                            {collection && !state.loading && !state.error && !state.rateLimited && (
                                <span className="anime-browse-collection-label">
                                    {collection.label.toUpperCase()}
                                    {" — "}
                                </span>
                            )}
                            {resultCountLabel}
                        </span>
                        <span>{pageFraction}</span>
                    </div>

                {state.rateLimited && state.anime.length > 0 && (
                    <div className="browse-rate-limit-banner" role="status" aria-live="polite">
                        <span>
                            METADATA RATE LIMIT REACHED (ANILIST). DISPLAYING PREVIOUS RESULTS.
                        </span>
                        <div className="browse-rate-limit-banner-actions">
                            {countdown !== null && countdown > 0 ? (
                                <span className="font-mono" style={{ color: "#c29b68" }}>
                                    COOLDOWN: {countdown}s
                                </span>
                            ) : (
                                <button type="button" onClick={handleRetry} className="font-mono">
                                    <RotateCcw size={12} /> RETRY NOW
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {state.error && state.anime.length > 0 && (
                    <div className="browse-rate-limit-banner is-error" role="status" aria-live="polite">
                        <span>
                            COULD NOT REFRESH CATALOG RESULTS. DISPLAYING PREVIOUS RESULTS.
                        </span>
                        <div className="browse-rate-limit-banner-actions">
                            <button type="button" onClick={handleRetry} className="font-mono">
                                <RotateCcw size={12} /> RETRY
                            </button>
                        </div>
                    </div>
                )}

                {state.loading ? (
                    <AnimeGridSkeleton count={PER_PAGE} />
                ) : state.rateLimited && state.anime.length === 0 ? (
                    <div className="anime-browse-empty" role="status" aria-live="polite">
                        <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "14px" }}>
                            <span>METADATA RATE LIMIT REACHED (ANILIST). PLEASE WAIT BEFORE RETRYING.</span>
                            {countdown !== null && countdown > 0 ? (
                                <span style={{ color: "#c29b68", opacity: 0.85 }}>COOLDOWN ACTIVE: {countdown}s REMAINING</span>
                            ) : (
                                <button type="button" onClick={handleRetry} className="browse-empty-retry-btn">
                                    <RotateCcw size={13} /> RETRY NOW
                                </button>
                            )}
                        </div>
                    </div>
                ) : state.error && state.anime.length === 0 ? (
                    <div className="anime-browse-empty" role="status" aria-live="polite">
                        <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "14px" }}>
                            <span>COULDN&apos;T LOAD THE CATALOG. PLEASE TRY AGAIN.</span>
                            <button type="button" onClick={handleRetry} className="browse-empty-retry-btn">
                                <RotateCcw size={13} /> RETRY
                            </button>
                        </div>
                    </div>
                ) : state.anime.length === 0 ? (
                    <div className="browse-empty-card" role="status" aria-live="polite">
                        <span className="browse-empty-eyebrow">ARCHIVE // ZERO MATCHES</span>
                        <h3>No matching anime entries found</h3>
                        <p className="browse-empty-desc">
                            {page > 1
                                ? "You have reached beyond the final page of results for this selection."
                                : "No anime matched the current combination of search, format, and filter constraints."}
                        </p>
                        <div className="browse-empty-actions">
                            {hasFilters && (
                                <button
                                    type="button"
                                    className="browse-empty-primary-btn"
                                    onClick={clearFilters}
                                >
                                    <RotateCcw size={13} aria-hidden="true" />
                                    <span>Reset All Filters</span>
                                </button>
                            )}
                            <button
                                type="button"
                                className="browse-empty-secondary-btn"
                                onClick={() =>
                                    router.push(`${pathname}?collection=top-airing`)
                                }
                            >
                                Explore Top Airing
                            </button>
                            <button
                                type="button"
                                className="browse-empty-secondary-btn"
                                onClick={() =>
                                    router.push(`${pathname}?collection=top-rated`)
                                }
                            >
                                View Top Rated
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="anime-browse-grid">
                        {state.anime.map((anime, index) => (
                            <AnimeCard
                                key={anime.id}
                                id={anime.id}
                                title={anime.title}
                                nativeTitle={anime.nativeTitle}
                                image={anime.poster}
                                banner={anime.banner}
                                score={anime.score ?? undefined}
                                episodes={anime.episodes ?? undefined}
                                format={anime.type}
                                year={anime.year}
                                status={anime.status}
                                studios={anime.studios}
                                genres={anime.genres}
                                description={anime.description}
                                trailerId={anime.trailerId}
                                idMal={anime.idMal}
                                priority={index < 5}
                            />
                        ))}
                    </div>
                )}

                <div className="anime-browse-pagination">
                    <button
                        type="button"
                        className="font-mono"
                        disabled={page === 1 || state.loading || (state.rateLimited && (countdown ?? 0) > 0)}
                        onClick={() => changePage(Math.max(1, page - 1))}
                    >
                        <ChevronLeft size={14} /> PREVIOUS
                    </button>
                    <span>{pageFraction}</span>
                    <button
                        type="button"
                        className="font-mono"
                        disabled={!pagination?.hasNextPage || state.loading || (state.rateLimited && (countdown ?? 0) > 0)}
                        onClick={() => changePage(page + 1)}
                    >
                        NEXT <ChevronRight size={14} />
                    </button>
                </div>
                </section>
            </main>

            <BrowseMobileFilterSheet
                open={mobileFiltersOpen}
                committed={{
                    status,
                    season,
                    seasonYear,
                    genres: selectedGenres,
                }}
                statusOptions={STATUS_OPTIONS}
                seasonOptions={SEASON_OPTIONS}
                yearOptions={YEAR_OPTIONS}
                returnFocusRef={filtersTriggerRef}
                onClose={() => setMobileFiltersOpen(false)}
                onApply={applyMobileFilters}
            />
        </>
    );
}

export default function BrowsePage() {
    return (
        <Suspense
            fallback={
                <>
                    <AnimeVerseLoader
                        title="EXPLORING THE ARCHIVE"
                        subtitle="Opening catalog shelves..."
                        badge="ANIMEVERSE · CATALOG INDEX"
                        variant="screen"
                    />
                    <AnimeNavbar />
                </>
            }
        >
            <BrowseContent />
        </Suspense>
    );
}
