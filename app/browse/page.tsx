"use client";

import { ChevronLeft, ChevronRight, RotateCcw, Search } from "lucide-react";
import { Suspense, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import AnimeCard from "../components/AnimeCard";
import AnimeNavbar from "../components/AnimeNavbar";
import { AnimeGridSkeleton } from "../components/ui/AnimeSkeletons";
import { AnimeVerseLoader } from "../components/ui/AnimeVerseLoader";
import FilterDropdown, { type FilterOption } from "../components/FilterDropdown";
import GenreFilter from "../components/GenreFilter";
import { GENRES, resolveGenre } from "../data/genres";
import { getAnimeCollection } from "../data/collections";
import type { Anime } from "../data/anime";

const PER_PAGE = 24;
const FORMATS = ["TV", "TV_SHORT", "MOVIE", "SPECIAL", "OVA", "ONA"];
const STATUSES = ["RELEASING", "FINISHED", "NOT_YET_RELEASED", "CANCELLED", "HIATUS"];
const SEASONS = ["WINTER", "SPRING", "SUMMER", "FALL"];
const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: CURRENT_YEAR - 1979 }, (_, index) => String(CURRENT_YEAR - index));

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
    total: number;
    hasNextPage: boolean;
    loading: boolean;
    error: boolean;
    errorMessage?: string;
    rateLimited: boolean;
    retryAfter: number | null;
};

const EMPTY_STATE: BrowseState = {
    anime: [],
    total: 0,
    hasNextPage: false,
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
    const selectedGenres = useMemo(
        () => selectedGenresFromParams(searchParams),
        [searchParams]
    );
    const format = searchParams.get("format") ?? "";
    const status = searchParams.get("status") ?? "";
    const season = searchParams.get("season") ?? "";
    const seasonYear = searchParams.get("seasonYear") ?? "";
    const urlSearch = searchParams.get("search") ?? "";
    // No dropdown for this yet — only ever arrives via a link (e.g. the
    // catalog rows' "Show All"), so it's read straight from the URL and
    // passed straight through to `/api/anime/browse`, which already
    // validates it against its own allow-list.
    const sort = searchParams.get("sort") ?? "";
    // The full-catalogue version of a home-page category (see
    // app/data/collections.ts) — e.g. `?collection=top-airing` from the
    // "Show All" link on the Top Airing row. Resolved here only to know its
    // label and to keep it out of the normal filter/chip UI; the actual
    // status/sort resolution happens server-side in /api/anime/browse.
    const collectionSlug = searchParams.get("collection") ?? "";
    const collection = getAnimeCollection(collectionSlug);
    // Dedicated 18+ entry point (see AnimeCategories) — never inferred from
    // any other filter, only ever this exact param.
    const isAdult = searchParams.get("adult") === "true";
    const requestKey = `${page}|${selectedGenres.join(",")}|${format}|${status}|${season}|${seasonYear}|${urlSearch}|${sort}|${collectionSlug}|${isAdult}`;

    const [state, setState] = useState<BrowseState>(EMPTY_STATE);
    const [trackedRequestKey, setTrackedRequestKey] = useState(requestKey);
    const [retryCount, setRetryCount] = useState(0);
    const [countdown, setCountdown] = useState<number | null>(null);

    // Only one of the Status/Season/Year dropdowns is open at a time.
    const [openDropdown, setOpenDropdown] = useState<
        "status" | "season" | "year" | null
    >(null);

    if (requestKey !== trackedRequestKey) {
        setTrackedRequestKey(requestKey);
        setState((previous) => ({
            ...previous,
            loading: true,
            error: false,
            rateLimited: false,
            retryAfter: null,
        }));
        setCountdown(null);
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
            // Typing a search query is leaving the named collection for
            // ad-hoc filtering, same as any other filter change.
            next.delete("collection");
            router.replace(`${pathname}?${next.toString()}`);
        }, 280);

        return () => window.clearTimeout(id);
    }, [searchInput, urlSearch, searchParams, pathname, router]);

    useEffect(() => {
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
        if (sort) params.set("sort", sort);
        if (collectionSlug) params.set("collection", collectionSlug);
        if (isAdult) params.set("adult", "true");

        fetch(`/api/anime/browse?${params.toString()}`, {
            signal: controller.signal,
        })
            .then(async (response) => {
                if (response.status === 429) {
                    const data = await response.json().catch(() => null);
                    const retryAfter = Number(
                        response.headers.get("Retry-After") ||
                        data?.retryAfter ||
                        60
                    );
                    if (cancelled) return;
                    setCountdown(retryAfter);
                    setState((previous) => ({
                        ...previous,
                        loading: false,
                        error: false,
                        rateLimited: true,
                        retryAfter,
                        errorMessage:
                            data?.message ||
                            "AniList metadata rate limit reached. Please wait before retrying.",
                    }));
                    return;
                }

                const data = await response.json();
                if (!response.ok) {
                    if (cancelled) return;
                    if (process.env.NODE_ENV !== "production") {
                        console.error(
                            "Browse request failed:",
                            data?.error || response.statusText
                        );
                    }
                    setState((previous) => ({
                        ...previous,
                        loading: false,
                        error: true,
                        rateLimited: false,
                        errorMessage:
                            data?.error || "Could not load the catalog. Please try again.",
                    }));
                    return;
                }

                if (cancelled) return;
                setState({
                    anime: data.anime ?? [],
                    total: data.pagination?.total ?? 0,
                    hasNextPage: Boolean(data.pagination?.hasNextPage),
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
    }, [collectionSlug, format, isAdult, page, requestKey, retryCount, season, seasonYear, selectedGenres, sort, status, urlSearch]);

    // `keepCollection` defaults to false: touching any real filter (status,
    // season, year, format, genre, search) is a deliberate move out of a
    // named collection ("Show All") into ad-hoc filtering, so it drops
    // `collection` from the URL — a clean transition back to normal filter
    // behavior, per the collection's own contract. Pagination is the one
    // caller that explicitly keeps browsing the SAME collection, just a
    // different page of it.
    const updateParams = (
        updates: Record<string, string | null>,
        { keepCollection = false }: { keepCollection?: boolean } = {}
    ) => {
        const next = new URLSearchParams(searchParams.toString());
        Object.entries(updates).forEach(([key, value]) => {
            if (value) next.set(key, value);
            else next.delete(key);
        });
        if (!keepCollection) next.delete("collection");
        router.push(`${pathname}?${next.toString()}`);
    };

    const applyGenres = (genres: string[]) => {
        updateParams({ genres: genres.length ? genres.join(",") : null, page: null });
    };

    const clearFilters = () => {
        router.push(pathname);
    };

    const hasFilters = selectedGenres.length > 0 || Boolean(format || status || season || seasonYear);

    // Active dropdown filters shown as removable chips outside the filter row.
    // Format isn't included here — its own state is already visible via the
    // active tab, so a redundant chip would just be clutter.
    const activeChips: { key: string; label: string; onRemove: () => void }[] = [
        ...(status ? [{ key: "status", label: `Status: ${labelFor(status)}`, onRemove: () => updateParams({ status: null, page: null }) }] : []),
        ...(season ? [{ key: "season", label: `Season: ${labelFor(season)}`, onRemove: () => updateParams({ season: null, page: null }) }] : []),
        ...(seasonYear ? [{ key: "seasonYear", label: `Year: ${seasonYear}`, onRemove: () => updateParams({ seasonYear: null, page: null }) }] : []),
        ...selectedGenres.map((genre) => ({
            key: `genre:${genre}`,
            label: `Genre: ${genre}`,
            onRemove: () => applyGenres(selectedGenres.filter((item) => item !== genre)),
        })),
    ];

    const totalPages = Math.max(1, Math.ceil(state.total / PER_PAGE));
    const pageFraction = `${String(page).padStart(2, "0")} / ${String(totalPages).padStart(2, "0")}`;

    return (
        <>
            <AnimeNavbar />
            <main className="anime-browse-page browse-discovery-page">
                <header className="anime-browse-header browse-discovery-header">
                    <span className="anime-browse-label">
                        {isAdult ? "18+" : "DISCOVER"}
                    </span>
                    <h1>{isAdult ? "18+ Browse" : "Browse"}</h1>
                </header>

                <div className="browse-search">
                    <Search size={15} aria-hidden="true" />
                    <input
                        type="text"
                        className="font-mono"
                        value={searchInput}
                        onChange={(event) => setSearchInput(event.target.value)}
                        placeholder="Search anime..."
                        aria-label="Search anime catalog"
                        autoComplete="off"
                        spellCheck={false}
                    />
                </div>

                <nav className="browse-format-tabs" aria-label="Format">
                    <button
                        type="button"
                        className={`font-mono${format ? "" : " active"}`}
                        onClick={() => updateParams({ format: null, page: null })}
                    >
                        All
                    </button>
                    {FORMATS.map((value) => (
                        <button
                            key={value}
                            type="button"
                            className={`font-mono${format === value ? " active" : ""}`}
                            onClick={() => updateParams({ format: value, page: null })}
                        >
                            {labelFor(value)}
                        </button>
                    ))}
                </nav>

                <section className="browse-discovery-controls" aria-label="Anime filters">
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
                    <GenreFilter allGenres={GENRES} selected={selectedGenres} onApply={applyGenres} autoApply />
                    {hasFilters && <button type="button" className="browse-discovery-clear font-mono" onClick={clearFilters}><RotateCcw size={14} /> CLEAR</button>}
                </section>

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

                <div className="anime-browse-meta">
                    <span>
                        {collection && !state.loading && !state.error && !state.rateLimited && (
                            <span className="anime-browse-collection-label">
                                {collection.label.toUpperCase()}
                                {" — "}
                            </span>
                        )}
                        {state.loading
                            ? "LOADING..."
                            : state.rateLimited
                                ? countdown !== null && countdown > 0
                                    ? `RATE LIMITED · RETRY IN ${countdown}S`
                                    : "RATE LIMITED · RETRY READY"
                                : state.error
                                    ? "BROWSE UNAVAILABLE"
                                    : `${state.total.toLocaleString()} ANIME`}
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
                    <AnimeGridSkeleton count={12} />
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
                    <div className="anime-browse-empty">NO ANIME MATCHED THESE FILTERS.</div>
                ) : (
                    <div className="anime-browse-grid">
                        {state.anime.map((anime) => (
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
                            />
                        ))}
                    </div>
                )}

                <div className="anime-browse-pagination">
                    <button
                        type="button"
                        className="font-mono"
                        disabled={page === 1 || state.loading || (state.rateLimited && (countdown ?? 0) > 0)}
                        onClick={() => updateParams({ page: String(Math.max(1, page - 1)) }, { keepCollection: true })}
                    >
                        <ChevronLeft size={14} /> PREVIOUS
                    </button>
                    <span>{pageFraction}</span>
                    <button
                        type="button"
                        className="font-mono"
                        disabled={!state.hasNextPage || state.loading || (state.rateLimited && (countdown ?? 0) > 0)}
                        onClick={() => updateParams({ page: String(page + 1) }, { keepCollection: true })}
                    >
                        NEXT <ChevronRight size={14} />
                    </button>
                </div>
            </main>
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
