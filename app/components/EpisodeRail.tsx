"use client";

import Link from "next/link";
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type MouseEvent as ReactMouseEvent,
    type WheelEvent as ReactWheelEvent,
} from "react";
import type { WatchMovie, WatchSeason } from "../data/anime";
import CarouselNavButton from "./ui/CarouselNavButton";
import {
    watchPill,
    watchSearchInput,
    watchSectionHeading,
} from "./watchUi";

export type NextAiring = {
    episode: number;
    airingAt: number;
    timeUntilAiring: number;
} | null;

/**
 * One episode row. `title` / `thumbnail` come from AniList streamingEpisodes
 * when available; otherwise the component falls back to "Episode N" and the
 * shared anime artwork.
 */
export type RailEpisode = {
    number: number;
    title?: string;
    thumbnail?: string | null;
    providerCount?: number;
};

type EpisodeRailProps = {
    seasons: WatchSeason[];
    movies: WatchMovie[];
    isMovie: boolean;
    episodes: RailEpisode[];
    currentEpisode: number;
    language: "sub" | "dub";
    animeTitle: string;
    bannerImage: string | null;
    /** Used when an episode has no thumbnail of its own. */
    fallbackThumbnail: string | null;
    nextAiring: NextAiring;
    onSelectEpisode: (episode: number) => void;
    /** Fired once when the airing countdown reaches zero (parent re-fetches). */
    onAiringElapsed?: () => void;
};

function pad(value: number) {
    return String(Math.max(0, Math.floor(value))).padStart(2, "0");
}

function SearchIcon() {
    return (
        <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
        </svg>
    );
}

function StackIcon({ className }: { className?: string }) {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="m12 2 9 5-9 5-9-5 9-5Z" />
            <path d="m3 12 9 5 9-5" />
            <path d="m3 17 9 5 9-5" />
        </svg>
    );
}

/**
 * Horizontal, drag-and-scroll Seasons row. Every season renders as a single
 * non-wrapping row; when it overflows, small circular arrows appear (only on
 * the side that still has more to reveal) and scroll by roughly one visible
 * group. Dragging with the mouse scrolls the row without triggering the
 * season link underneath — a real drag suppresses the click that would
 * otherwise fire on release.
 */
function SeasonsRow({ seasons }: { seasons: WatchSeason[] }) {
    const scrollerRef = useRef<HTMLDivElement>(null);
    const activeSeasonRef = useRef<HTMLSpanElement | null>(null);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);
    const dragRef = useRef<{
        startX: number;
        startScrollLeft: number;
        moved: boolean;
    } | null>(null);

    const updateScrollState = useCallback(() => {
        const el = scrollerRef.current;
        if (!el) return;
        const maxScroll = el.scrollWidth - el.clientWidth;
        setCanScrollLeft(el.scrollLeft > 4);
        setCanScrollRight(maxScroll > 4 && el.scrollLeft < maxScroll - 4);
    }, []);

    useEffect(() => {
        updateScrollState();

        const el = scrollerRef.current;
        if (!el) return;

        el.addEventListener("scroll", updateScrollState, {
            passive: true,
        });
        window.addEventListener("resize", updateScrollState);

        return () => {
            el.removeEventListener("scroll", updateScrollState);
            window.removeEventListener("resize", updateScrollState);
        };
        // Re-measure whenever the season list itself changes (new anime).
    }, [updateScrollState, seasons.length]);

    // Keep active season visible within the scroller
    useEffect(() => {
        const el = scrollerRef.current;
        const active = activeSeasonRef.current;
        if (!el || !active) return;

        const elLeft = el.scrollLeft;
        const elRight = elLeft + el.clientWidth;
        const activeLeft = active.offsetLeft;
        const activeRight = activeLeft + active.offsetWidth;

        if (activeLeft < elLeft + 36) {
            el.scrollTo({
                left: Math.max(0, activeLeft - 36),
                behavior: "smooth",
            });
        } else if (activeRight > elRight - 36) {
            el.scrollTo({
                left: activeRight - el.clientWidth + 36,
                behavior: "smooth",
            });
        }
    }, [seasons]);

    const scrollByGroup = (direction: 1 | -1) => {
        const el = scrollerRef.current;
        if (!el) return;
        el.scrollBy({
            left: direction * el.clientWidth * 0.75,
            behavior: "smooth",
        });
    };

    // Vertical wheel/trackpad input scrolls the row horizontally, same as a
    // native horizontal-only overflow area — useful for plain mouse wheels.
    const onWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
        const el = scrollerRef.current;
        if (!el || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
        el.scrollLeft += event.deltaY;
    };

    const onMouseDown = (event: ReactMouseEvent<HTMLDivElement>) => {
        const el = scrollerRef.current;
        if (!el || event.button !== 0) return;

        const drag = {
            startX: event.clientX,
            startScrollLeft: el.scrollLeft,
            moved: false,
        };
        dragRef.current = drag;

        const onMouseMove = (moveEvent: MouseEvent) => {
            const delta = moveEvent.clientX - drag.startX;
            if (Math.abs(delta) > 4) drag.moved = true;
            el.scrollLeft = drag.startScrollLeft - delta;
        };

        const onMouseUp = () => {
            window.removeEventListener("mousemove", onMouseMove);
            window.removeEventListener("mouseup", onMouseUp);
        };

        window.addEventListener("mousemove", onMouseMove);
        window.addEventListener("mouseup", onMouseUp, { once: true });
    };

    // Capture phase runs before the season Link's own click handler, so a
    // real drag (moved past the threshold) can swallow the click that would
    // otherwise navigate — a plain click (no movement) is left untouched.
    const onClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
        if (dragRef.current?.moved) {
            event.preventDefault();
            event.stopPropagation();
        }
        dragRef.current = null;
    };

    return (
        <div className="relative min-w-0 w-full">
            {canScrollLeft && (
                <div className="absolute left-0 inset-y-0 z-10 flex items-center pr-3 pl-0.5 bg-gradient-to-r from-[#0f0d0b] via-[#0f0d0b]/90 to-transparent pointer-events-none">
                    <CarouselNavButton
                        direction="left"
                        size="sm"
                        label="Scroll seasons left"
                        onClick={() => scrollByGroup(-1)}
                        className="pointer-events-auto h-7 w-7 min-w-[28px] shadow-md"
                    />
                </div>
            )}

            <div
                ref={scrollerRef}
                className="flex min-w-0 w-full flex-nowrap items-center gap-2 overflow-x-auto scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] cursor-grab select-none active:cursor-grabbing [&::-webkit-scrollbar]:hidden px-0.5 py-0.5 scroll-px-4"
                onWheel={onWheel}
                onMouseDown={onMouseDown}
                onClickCapture={onClickCapture}
            >
                {seasons.map((season) =>
                    season.isCurrent ? (
                        <span
                            key={season.id}
                            ref={activeSeasonRef}
                            aria-current="true"
                            title={season.title}
                            className={`${watchPill(true, false)} shrink-0 whitespace-nowrap`}
                        >
                            {season.label}
                        </span>
                    ) : (
                        <Link
                            key={season.id}
                            href={`/anime/${season.id}`}
                            title={season.title}
                            className={`${watchPill(false)} shrink-0 whitespace-nowrap`}
                        >
                            {season.label}
                        </Link>
                    )
                )}
                <div className="w-3 shrink-0 pointer-events-none" aria-hidden="true" />
            </div>

            {canScrollRight && (
                <div className="absolute right-0 inset-y-0 z-10 flex items-center pl-3 pr-0.5 bg-gradient-to-l from-[#0f0d0b] via-[#0f0d0b]/90 to-transparent pointer-events-none">
                    <CarouselNavButton
                        direction="right"
                        size="sm"
                        label="Scroll seasons right"
                        onClick={() => scrollByGroup(1)}
                        className="pointer-events-auto h-7 w-7 min-w-[28px] shadow-md"
                    />
                </div>
            )}
        </div>
    );
}

function EpisodeCardItem({
    episode,
    isCurrent,
    fallbackThumbnail,
    languageLabel,
    onSelect,
    activeRef,
}: {
    episode: RailEpisode;
    isCurrent: boolean;
    fallbackThumbnail: string | null;
    languageLabel: string;
    onSelect: () => void;
    activeRef?: (el: HTMLButtonElement | null) => void;
}) {
    const [imgFailed, setImgFailed] = useState(false);
    const thumb = !imgFailed ? (episode.thumbnail || fallbackThumbnail) : null;
    const providerCount = episode.providerCount ?? 0;
    const heading = episode.title?.trim() || `Episode ${episode.number}`;

    return (
        <button
            ref={activeRef}
            type="button"
            onClick={onSelect}
            aria-current={isCurrent}
            className={`group/ep relative flex min-h-[72px] w-full cursor-pointer overflow-hidden rounded-lg border text-left transition-colors duration-150 ${
                isCurrent
                    ? "border-[#c29b68] bg-[#1e1a16]"
                    : "border-[#2e2720] bg-[#171411] hover:border-[#6e665b] hover:bg-[#1e1a16]"
            }`}
        >
            {/* Left indicator bar for active episode */}
            {isCurrent && (
                <div className="absolute left-0 inset-y-0 w-1 bg-[#c29b68] rounded-r z-10" />
            )}

            {thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={thumb}
                    alt=""
                    onError={() => setImgFailed(true)}
                    className="absolute inset-0 h-full w-full object-cover brightness-90 saturate-[1.05] transition-transform duration-200 group-hover/ep:scale-[1.03]"
                />
            ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-[#1e1a16] via-[#171411] to-[#0f0d0b] opacity-80" />
            )}

            {/* Readability scrim */}
            <div className="absolute inset-0 bg-[#0f0d0b]/80" />

            <div className="relative flex w-full items-start justify-between gap-2 p-2.5 pl-3 z-10">
                <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold leading-snug text-[#f5f0e8] group-hover/ep:text-[#c29b68] line-clamp-2 break-words">
                        {heading}
                    </p>

                    <p className="mt-1 truncate font-mono text-[11px] text-[#a89f91]">
                        <span>EP {episode.number}</span>
                        <span className="text-[#6e665b]">{" · "}</span>
                        <span className="text-[#f5f0e8]">{languageLabel}</span>
                    </p>

                    {(isCurrent || providerCount > 0) && (
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                            {isCurrent && (
                                <span className="inline-flex items-center gap-1 rounded border border-[#c29b68]/40 bg-[#171411] px-1.5 py-px font-mono text-[11px] font-semibold text-[#c29b68]">
                                    <BoltIcon className="h-2.5 w-2.5" />
                                    Now Playing
                                </span>
                            )}
                            {providerCount > 0 && (
                                <span className="inline-flex items-center gap-1 rounded border border-[#2e2720] bg-[#1e1a16] px-1.5 py-px font-mono text-[11px] font-medium text-[#a89f91]">
                                    <StackIcon className="h-2.5 w-2.5" />
                                    {providerCount}{" "}
                                    {providerCount === 1 ? "Provider" : "Providers"}
                                </span>
                            )}
                        </div>
                    )}
                </div>

                <span className="shrink-0 rounded border border-[#2e2720] bg-[#1e1a16] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#a89f91] group-hover/ep:border-[#c29b68] group-hover/ep:text-[#c29b68]">
                    EP {episode.number}
                </span>
            </div>
        </button>
    );
}

function BoltIcon({ className }: { className?: string }) {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
        >
            <path d="M13 2 3 14h7l-1 8 10-12h-7l1-8Z" />
        </svg>
    );
}

const AIRING_FORMAT = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
});

export default function EpisodeRail({
    seasons,
    movies,
    isMovie,
    episodes,
    currentEpisode,
    language,
    animeTitle,
    bannerImage,
    fallbackThumbnail,
    nextAiring,
    onSelectEpisode,
    onAiringElapsed,
}: EpisodeRailProps) {
    const [query, setQuery] = useState("");
    const activeEpisodeRef = useRef<HTMLButtonElement | null>(null);
    const episodeListContainerRef = useRef<HTMLDivElement | null>(null);
    const [nowSeconds, setNowSeconds] = useState(() =>
        Math.floor(Date.now() / 1000)
    );

    useEffect(() => {
        // Keep active episode in view within the internal scroll container ONLY, without jumping page scroll
        const container = episodeListContainerRef.current;
        const activeEl = activeEpisodeRef.current;
        if (!container || !activeEl) return;

        const containerTop = container.scrollTop;
        const containerBottom = containerTop + container.clientHeight;
        const elemTop = activeEl.offsetTop - container.offsetTop;
        const elemBottom = elemTop + activeEl.clientHeight;

        if (elemTop < containerTop) {
            container.scrollTo({ top: elemTop, behavior: "smooth" });
        } else if (elemBottom > containerBottom) {
            container.scrollTo({
                top: elemBottom - container.clientHeight,
                behavior: "smooth",
            });
        }
    }, [currentEpisode]);

    useEffect(() => {
        if (!nextAiring) return;

        const id = window.setInterval(() => {
            setNowSeconds(Math.floor(Date.now() / 1000));
        }, 1000);

        return () => window.clearInterval(id);
    }, [nextAiring]);

    const remaining = nextAiring
        ? Math.max(0, nextAiring.airingAt - nowSeconds)
        : null;

    // Tell the parent to re-fetch AniList once the countdown hits zero.
    const elapsed = nextAiring != null && remaining === 0;

    useEffect(() => {
        if (elapsed) onAiringElapsed?.();
    }, [elapsed, onAiringElapsed]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();

        if (!q) return episodes;

        return episodes.filter(
            (episode) =>
                String(episode.number).includes(q) ||
                `episode ${episode.number}`.includes(q) ||
                (episode.title ?? "").toLowerCase().includes(q)
        );
    }, [episodes, query]);

    const languageLabel =
        language === "dub" ? "English Dub" : "English Sub";

    const showCountdown =
        nextAiring != null && remaining != null && remaining > 0;

    const days = remaining != null ? Math.floor(remaining / 86400) : 0;
    const hours =
        remaining != null ? Math.floor((remaining % 86400) / 3600) : 0;
    const minutes =
        remaining != null ? Math.floor((remaining % 3600) / 60) : 0;
    const seconds = remaining != null ? remaining % 60 : 0;

    const airingLabel =
        nextAiring != null
            ? AIRING_FORMAT.format(
                  new Date(nextAiring.airingAt * 1000)
              )
            : null;

    const sectionHeading = `mb-3 ${watchSectionHeading}`;

    const scrollArea = "overflow-y-auto scroll-smooth pr-1";

    return (
        <div className="space-y-4 min-w-0 w-full">
            {seasons.length > 0 && (
                <section className="min-w-0 w-full">
                    <h3 className={sectionHeading}>Seasons</h3>

                    <SeasonsRow seasons={seasons} />
                </section>
            )}

            {showCountdown && (
                <div className="relative overflow-hidden rounded-xl border border-[#2e2720] bg-[#171411]">
                    {bannerImage && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                            src={bannerImage}
                            alt=""
                            className="absolute inset-0 h-full w-full object-cover opacity-25"
                        />
                    )}
                    <div className="absolute inset-0 bg-[#171411]/85" />

                    <div className="relative p-3.5">
                        <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5 font-mono text-[11px] font-medium tracking-wide text-[#6e665b]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#c29b68]" />
                                Next Airing
                            </span>
                            <span className="font-mono text-[11px] font-semibold text-[#c29b68]">
                                EP {nextAiring!.episode}
                            </span>
                        </div>

                        {airingLabel && (
                            <p className="mt-1 font-mono text-xs text-[#a89f91]">
                                {airingLabel}
                            </p>
                        )}

                        <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                            {(
                                [
                                    ["DAYS", days],
                                    ["HRS", hours],
                                    ["MIN", minutes],
                                    ["SEC", seconds],
                                ] as const
                            ).map(([label, value]) => (
                                <div
                                    key={label}
                                    className="rounded-lg border border-[#2e2720] bg-[#1e1a16] py-1.5 text-center"
                                >
                                    <div className="font-mono text-xs sm:text-sm font-bold text-[#f5f0e8]">
                                        {pad(value)}
                                    </div>
                                    <div className="font-mono text-[10px] font-medium tracking-wider text-[#6e665b]">
                                        {label}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            <section>
                <div className="mb-2.5 flex items-center justify-between">
                    <h3 className={sectionHeading}>Episodes</h3>
                    <span className="font-mono text-[11px] text-white/45">
                        {filtered.length} total
                    </span>
                </div>

                {isMovie ? (
                    <div className="relative overflow-hidden rounded-xl border border-[#2e2720] bg-[#171411]">
                        {(fallbackThumbnail || bannerImage) && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                                src={
                                    (fallbackThumbnail ??
                                        bannerImage) as string
                                }
                                alt=""
                                className="absolute inset-0 h-full w-full object-cover opacity-30"
                            />
                        )}
                        <div className="absolute inset-0 bg-[#0f0d0b]/80" />
                        <div className="relative p-3">
                            <span className="inline-flex items-center gap-1 rounded border border-[#c29b68]/40 bg-[#1e1a16] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#c29b68]">
                                <BoltIcon className="h-2.5 w-2.5" />
                                Now Playing
                            </span>
                            <p className="mt-1.5 truncate text-xs font-semibold text-[#f5f0e8]">
                                {animeTitle}
                            </p>
                            <p className="mt-1 font-mono text-[11px] text-[#a89f91]">
                                <span>Full Movie</span>
                                <span className="text-[#6e665b]">{" · "}</span>
                                <span className="text-[#f5f0e8]">{languageLabel}</span>
                            </p>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="relative mb-2.5">
                            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6e665b]">
                                <SearchIcon />
                            </span>

                            <input
                                type="text"
                                value={query}
                                onChange={(event) =>
                                    setQuery(event.target.value)
                                }
                                placeholder="Search episodes ..."
                                aria-label="Search episodes"
                                className={watchSearchInput}
                            />
                        </div>

                        <div
                            ref={episodeListContainerRef}
                            className={`max-h-[50vh] sm:max-h-[60vh] lg:max-h-[calc(100vh-22rem)] space-y-1.5 ${scrollArea}`}
                        >
                            {episodes.length === 0 ? (
                                <div className="space-y-2 py-1" role="status" aria-label="Loading episode list">
                                    <span className="sr-only">Loading episode list...</span>
                                    {Array.from({ length: 5 }, (_, i) => (
                                        <div key={i} className="h-16 rounded-lg border border-[#2e2720] bg-[#171411] p-2.5 flex items-center gap-3 animate-pulse">
                                            <div className="h-11 w-16 rounded bg-[#1e1a16] shrink-0" />
                                            <div className="flex-1 space-y-1.5">
                                                <div className="h-3 w-3/4 rounded bg-[#1e1a16]" />
                                                <div className="h-2.5 w-1/4 rounded bg-[#1e1a16]" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : filtered.length === 0 ? (
                                <p className="py-6 text-center text-xs text-[#6e665b]">
                                    No episodes match “{query}”.
                                </p>
                            ) : (
                                filtered.map((episode) => {
                                    const isCurrent =
                                        episode.number ===
                                        currentEpisode;

                                    return (
                                        <EpisodeCardItem
                                            key={episode.number}
                                            episode={episode}
                                            isCurrent={isCurrent}
                                            fallbackThumbnail={fallbackThumbnail}
                                            languageLabel={languageLabel}
                                            onSelect={() =>
                                                onSelectEpisode(
                                                    episode.number
                                                )
                                            }
                                            activeRef={
                                                isCurrent
                                                    ? (el) => {
                                                          activeEpisodeRef.current = el;
                                                      }
                                                    : undefined
                                            }
                                        />
                                    );
                                })
                            )}
                        </div>
                    </>
                )}
            </section>

             {movies.length > 0 && (
                 <section>
                     <h3 className={sectionHeading}>Movies</h3>

                     <div className={`max-h-[40vh] space-y-1.5 ${scrollArea}`}>
                         {movies.map((movie) => (
                             <Link
                                 key={movie.id}
                                 href={`/anime/${movie.id}`}
                                 className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[#2e2720] bg-[#171411] p-2 transition-colors duration-150 hover:border-[#6e665b] hover:bg-[#1e1a16]"
                             >
                                <div className="aspect-[2/3] w-10 shrink-0 overflow-hidden rounded bg-white/5">
                                    {movie.poster && (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            src={movie.poster}
                                            alt=""
                                            className="h-full w-full object-cover"
                                        />
                                    )}
                                </div>

                                <span className="min-w-0 flex-1 truncate text-xs font-medium text-white/85">
                                    {movie.title}
                                </span>

                                <span className="shrink-0 rounded border border-white/10 bg-white/[0.04] px-1.5 py-px font-mono text-[11px] font-medium text-white/50">
                                    Movie
                                </span>
                            </Link>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}
