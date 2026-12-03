"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
    ArrowUpDown,
    Check,
    ChevronLeft,
    ChevronRight,
    Layers,
    Play,
    Search,
    X,
} from "lucide-react";
import { PROVIDERS } from "../ProviderModal";
import type { WatchSeason } from "../../data/anime";

export type DetailEpisode = {
    number: number;
    title: string | null;
    thumbnail: string | null;
};

export type AnimeDetailEpisodesTabProps = {
    episodes: DetailEpisode[];
    totalEpisodes?: number;
    currentEpisode?: number | null;
    providerCount?: number;
    seasons?: WatchSeason[];
    onSelectEpisode: (episodeNumber: number) => void;
    onSelectSeason?: (seasonId: string) => void;
};

const RANGE_SIZE = 50;

export default function AnimeDetailEpisodesTab({
    episodes,
    totalEpisodes,
    currentEpisode,
    providerCount = PROVIDERS.length,
    seasons,
    onSelectEpisode,
    onSelectSeason,
}: AnimeDetailEpisodesTabProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
    const [activeRangeIndex, setActiveRangeIndex] = useState(0);
    const rangeListRef = useRef<HTMLDivElement>(null);

    const totalCount = totalEpisodes ?? episodes.length;

    // Season information
    const hasMultipleSeasons = seasons && seasons.length > 1;
    const currentSeasonIndex = seasons ? seasons.findIndex((s) => s.isCurrent) : -1;
    const currentSeason = currentSeasonIndex >= 0 && seasons ? seasons[currentSeasonIndex] : null;
    const prevSeason = currentSeasonIndex > 0 && seasons ? seasons[currentSeasonIndex - 1] : null;
    const nextSeason = currentSeasonIndex >= 0 && seasons && currentSeasonIndex < seasons.length - 1 ? seasons[currentSeasonIndex + 1] : null;

    // Build episode ranges for long series (e.g. 1-50, 51-100, etc.)
    const ranges = useMemo(() => {
        if (totalCount <= RANGE_SIZE) return [];
        const result: { start: number; end: number; label: string }[] = [];
        for (let i = 0; i < totalCount; i += RANGE_SIZE) {
            const start = i + 1;
            const end = Math.min(i + RANGE_SIZE, totalCount);
            result.push({
                start,
                end,
                label: `${start}–${end}`,
            });
        }
        return result;
    }, [totalCount]);

    // Ensure the active range remains visible when selected
    useEffect(() => {
        if (rangeListRef.current && ranges.length > 0) {
            const activeBtn = rangeListRef.current.querySelector<HTMLElement>(".anime-episode-range-btn.is-active");
            if (activeBtn) {
                activeBtn.scrollIntoView({
                    behavior: "smooth",
                    block: "nearest",
                    inline: "nearest",
                });
            }
        }
    }, [activeRangeIndex, ranges.length]);

    // Filter and sort episodes across the entire selected season
    const filteredEpisodes = useMemo(() => {
        let list = [...episodes];
        const query = searchQuery.trim().toLowerCase();

        // Search matches across the complete season
        if (query) {
            const num = parseInt(query, 10);
            list = list.filter((ep) => {
                if (!isNaN(num) && ep.number === num) return true;
                if (ep.title && ep.title.toLowerCase().includes(query)) return true;
                return String(ep.number).includes(query);
            });
        } else if (ranges.length > 0) {
            // Apply range filter only when not searching
            const currentRange = ranges[activeRangeIndex];
            if (currentRange) {
                list = list.filter(
                    (ep) => ep.number >= currentRange.start && ep.number <= currentRange.end
                );
            }
        }

        // Apply sort
        if (sortOrder === "desc") {
            list.sort((a, b) => b.number - a.number);
        } else {
            list.sort((a, b) => a.number - b.number);
        }

        return list;
    }, [episodes, searchQuery, ranges, activeRangeIndex, sortOrder]);

    if (totalCount === 0) {
        return (
            <div className="anime-episodes-empty">
                <p>No episodes available in archive.</p>
            </div>
        );
    }

    return (
        <div className="anime-episode-explorer">
            {/* FRANCHISE SEASON STRUCTURE HEADER & SELECTOR (Rendered only when real seasons exist) */}
            {hasMultipleSeasons && (
                <div className="anime-season-strip">
                    <div className="anime-season-strip-header">
                        <div className="anime-season-strip-title">
                            <Layers size={14} className="text-[#c29b68] shrink-0" aria-hidden="true" />
                            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#c29b68]">
                                Franchise Structure &bull; {seasons.length} Seasons
                            </span>
                        </div>

                        {/* Prev / Next Installment Quick Navigation */}
                        <div className="anime-season-nav-actions">
                            {prevSeason && onSelectSeason && (
                                <button
                                    type="button"
                                    onClick={() => onSelectSeason(prevSeason.id)}
                                    className="anime-season-nav-btn"
                                    title={`Go to ${prevSeason.label}`}
                                >
                                    <ChevronLeft size={13} aria-hidden="true" className="shrink-0" />
                                    <span>
                                        Prev: {prevSeason.label}
                                        {prevSeason.episodeCount != null && prevSeason.episodeCount > 0
                                            ? ` (${prevSeason.episodeCount} eps)`
                                            : " (TBA)"}
                                    </span>
                                </button>
                            )}

                            {nextSeason && onSelectSeason && (
                                <button
                                    type="button"
                                    onClick={() => onSelectSeason(nextSeason.id)}
                                    className="anime-season-nav-btn"
                                    title={`Go to ${nextSeason.label}`}
                                >
                                    <span>
                                        Next: {nextSeason.label}
                                        {nextSeason.episodeCount != null && nextSeason.episodeCount > 0
                                            ? ` (${nextSeason.episodeCount} eps)`
                                            : " (TBA)"}
                                    </span>
                                    <ChevronRight size={13} aria-hidden="true" className="shrink-0" />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Season Selector Tabs */}
                    <div className="anime-season-tabs" role="tablist" aria-label="Franchise Seasons">
                        {seasons.map((s) => {
                            const isCurrentSeason = s.isCurrent;
                            const epCountLabel =
                                s.episodeCount != null && s.episodeCount > 0
                                    ? `${s.episodeCount} ${s.episodeCount === 1 ? "episode" : "episodes"}`
                                    : "Episode count TBA";

                            return (
                                <button
                                    key={s.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={isCurrentSeason}
                                    onClick={() => {
                                        if (!isCurrentSeason && onSelectSeason) {
                                            onSelectSeason(s.id);
                                        }
                                    }}
                                    className={`anime-season-tab-btn ${
                                        isCurrentSeason ? "is-selected-season" : ""
                                    }`}
                                >
                                    <span className="font-bold">{s.label}</span>
                                    <span className="anime-season-tab-eps">&mdash; {epCountLabel}</span>
                                    {isCurrentSeason && (
                                        <span className="anime-season-active-tag">Active</span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* EXPLORER TOOLBAR: Search, Range Selector, Sort */}
            <div className="anime-episode-toolbar">
                {/* Search bar (Searches complete selected season) */}
                <div className="anime-episode-search-wrapper">
                    <Search size={14} className="anime-episode-search-icon" aria-hidden="true" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={`Search ${totalCount} episodes${currentSeason ? ` in ${currentSeason.label}` : ""}…`}
                        className="anime-episode-search-input"
                        aria-label="Search episodes"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => setSearchQuery("")}
                            className="anime-episode-search-clear"
                            aria-label="Clear search"
                        >
                            <X size={13} />
                        </button>
                    )}
                </div>

                <div className="anime-episode-controls-right">
                    {/* Range Tabs (visible when totalCount > RANGE_SIZE and not searching) */}
                    {ranges.length > 0 && !searchQuery && (
                        <div
                            ref={rangeListRef}
                            className="anime-episode-ranges"
                            role="tablist"
                            aria-label="Episode ranges"
                        >
                            {ranges.map((range, idx) => (
                                <button
                                    key={range.label}
                                    type="button"
                                    role="tab"
                                    aria-selected={activeRangeIndex === idx}
                                    onClick={() => setActiveRangeIndex(idx)}
                                    className={`anime-episode-range-btn ${
                                        activeRangeIndex === idx ? "is-active" : ""
                                    }`}
                                >
                                    {range.label}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* Sort Order Toggle */}
                    <button
                        type="button"
                        onClick={() => setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))}
                        className="anime-episode-sort-btn"
                        title={sortOrder === "asc" ? "Sorting oldest first" : "Sorting newest first"}
                        aria-label={`Sort order: ${sortOrder === "asc" ? "Oldest First" : "Newest First"}`}
                    >
                        <ArrowUpDown size={13} aria-hidden="true" />
                        <span>{sortOrder === "asc" ? "1 → N" : "N → 1"}</span>
                    </button>
                </div>
            </div>

            {/* RESULTS COUNT & FILTER FEEDBACK */}
            {searchQuery && (
                <div className="anime-episode-search-status">
                    <span>
                        Showing {filteredEpisodes.length} {filteredEpisodes.length === 1 ? "result" : "results"} for &ldquo;{searchQuery}&rdquo; across this season
                    </span>
                    <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        className="anime-episode-reset-link"
                    >
                        Reset search
                    </button>
                </div>
            )}

            {/* EPISODE ROWS LIST */}
            {filteredEpisodes.length === 0 ? (
                <div className="anime-episodes-empty">
                    {searchQuery ? (
                        <>
                            <p>No episodes found matching &ldquo;{searchQuery}&rdquo;.</p>
                            <button
                                type="button"
                                onClick={() => setSearchQuery("")}
                                className="anime-detail-secondary"
                            >
                                Clear Search Filter
                            </button>
                        </>
                    ) : (
                        <p>Episodes have not yet been announced or released for this installment.</p>
                    )}
                </div>
            ) : (
                <div className="anime-episode-grid">
                    {filteredEpisodes.map((episode) => {
                        const isCurrent = currentEpisode === episode.number;
                        const isWatched = currentEpisode !== null && currentEpisode !== undefined && episode.number < currentEpisode;
                        const epLabel = String(episode.number).padStart(2, "0");
                        const epTitle = episode.title || `Episode ${episode.number}`;

                        return (
                            <button
                                key={episode.number}
                                type="button"
                                onClick={() => onSelectEpisode(episode.number)}
                                className={`anime-episode-row ${isCurrent ? "is-current" : ""} ${
                                    isWatched ? "is-watched" : ""
                                }`}
                                aria-label={`Play Episode ${episode.number}: ${epTitle}`}
                            >
                                {/* THUMBNAIL STILL */}
                                <div className="anime-episode-thumb-container">
                                    {episode.thumbnail ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            src={episode.thumbnail}
                                            alt=""
                                            loading="lazy"
                                            className="anime-episode-thumb"
                                        />
                                    ) : (
                                        <div className="anime-episode-thumb-fallback">
                                            <span>EP {episode.number}</span>
                                        </div>
                                    )}

                                    <div className="anime-episode-play-overlay">
                                        <div className="anime-episode-play-icon">
                                            <Play size={14} fill="currentColor" />
                                        </div>
                                    </div>

                                    {/* Small badge overlay */}
                                    <div className="anime-episode-badge-overlay">
                                        {isCurrent ? (
                                            <span className="anime-episode-badge is-current">PLAYING</span>
                                        ) : isWatched ? (
                                            <span className="anime-episode-badge is-watched">
                                                <Check size={10} /> WATCHED
                                            </span>
                                        ) : (
                                            <span className="anime-episode-badge">EP {epLabel}</span>
                                        )}
                                    </div>
                                </div>

                                {/* EPISODE INFO */}
                                <div className="anime-episode-info">
                                    <div className="anime-episode-header-row">
                                        <span className="anime-episode-num-tag">
                                            EPISODE {episode.number}
                                        </span>
                                        <span className="anime-episode-providers-tag">
                                            {providerCount} {providerCount === 1 ? "source" : "sources"}
                                        </span>
                                    </div>

                                    <h3 className="anime-episode-title" title={epTitle}>
                                        {epTitle}
                                    </h3>

                                    <div className="anime-episode-meta-row">
                                        <span className="anime-episode-audio">Sub &bull; Dub</span>
                                        {isCurrent && (
                                            <span className="anime-episode-resume-tag">
                                                Resume Playback
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
