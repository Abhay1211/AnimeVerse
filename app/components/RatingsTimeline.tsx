"use client";

import { useMemo, useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, Play, RotateCcw, Sparkles } from "lucide-react";
import type { Anime } from "../data/anime";
import { GENRES } from "../data/genres";
import { seedAnimePreview } from "./anime-detail/AnimeArchiveLoader";
import { AnimeVerseLoader } from "./ui/AnimeVerseLoader";

type TimeRange = "5Y" | "10Y" | "20Y" | "ALL";
type AnimeTypeFilter = "ALL" | "TV" | "MOVIE" | "OVA";

interface RatingsTimelineProps {
    anime: Anime[];
    loading?: boolean;
}

interface YearStats {
    year: number;
    count: number;
    avgScore: number;
    topScore: number;
    topAnime: Anime | null;
    titles: string[];
}

export default function RatingsTimeline({
    anime = [],
    loading = false,
}: RatingsTimelineProps) {
    const [timeRange, setTimeRange] = useState<TimeRange>("10Y");
    const [selectedGenre, setSelectedGenre] = useState<string>("ALL");
    const [selectedType, setSelectedType] = useState<AnimeTypeFilter>("ALL");
    const [selectedYear, setSelectedYear] = useState<number | null>(null);
    const [hoveredYear, setHoveredYear] = useState<YearStats | null>(null);
    const [extraAnime, setExtraAnime] = useState<Anime[]>([]);

    // State for the selected year's compact anime collection
    const [selectedYearAnime, setSelectedYearAnime] = useState<Anime[]>([]);
    const [loadingYearAnime, setLoadingYearAnime] = useState(false);
    const [showAllYearAnime, setShowAllYearAnime] = useState(false);

    // Cache of fetched anime per year + filter combination to avoid refetching
    const yearAnimeCache = useRef<Map<string, Anime[]>>(new Map());

    const containerRef = useRef<HTMLDivElement>(null);
    const collectionRef = useRef<HTMLDivElement>(null);
    const svgRef = useRef<SVGSVGElement>(null);

    // Fetch an initial sample of all-time favorite anime on mount
    // to enrich historical years across decades
    useEffect(() => {
        let active = true;
        fetch("/api/anime/browse?sort=FAVOURITES_DESC&perPage=50")
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (!active || !data || !Array.isArray(data.anime)) return;
                setExtraAnime(data.anime);
            })
            .catch(() => {
                // Background enrichment
            });

        return () => {
            active = false;
        };
    }, []);

    // Combine and deduplicate anime by id
    const allAnime = useMemo(() => {
        const map = new Map<string, Anime>();
        for (const item of anime) {
            if (item && item.id) map.set(item.id, item);
        }
        for (const item of extraAnime) {
            if (item && item.id && !map.has(item.id)) map.set(item.id, item);
        }
        return Array.from(map.values());
    }, [anime, extraAnime]);

    const currentYear = useMemo(() => new Date().getFullYear(), []);

    // Compute active year bounds based on TimeRange
    const { startYear, endYear } = useMemo(() => {
        let start = currentYear - 9;
        const end = currentYear;

        if (timeRange === "5Y") {
            start = currentYear - 4;
        } else if (timeRange === "10Y") {
            start = currentYear - 9;
        } else if (timeRange === "20Y") {
            start = currentYear - 19;
        } else if (timeRange === "ALL") {
            const years = allAnime
                .map((a) => a.year ?? a.startDate?.year)
                .filter((y): y is number => typeof y === "number" && y > 1980);
            start = years.length ? Math.max(1995, Math.min(...years)) : currentYear - 25;
        }

        return { startYear: start, endYear: end };
    }, [timeRange, currentYear, allAnime]);

    // Aggregate statistics per year with active filters applied
    const yearStatsList = useMemo(() => {
        const statsMap = new Map<
            number,
            { scores: number[]; topScore: number; topAnime: Anime | null; titles: string[] }
        >();

        // Pre-populate every year in range for continuous timeline
        for (let y = startYear; y <= endYear; y++) {
            statsMap.set(y, { scores: [], topScore: 0, topAnime: null, titles: [] });
        }

        for (const item of allAnime) {
            const y = item.year ?? item.startDate?.year;
            if (!y || y < startYear || y > endYear) continue;

            // Genre filter
            if (selectedGenre !== "ALL" && !item.genres.includes(selectedGenre)) {
                continue;
            }

            // Anime type filter (TV, MOVIE, OVA)
            if (selectedType !== "ALL") {
                const itemType = (item.type || "").toUpperCase();
                if (selectedType === "TV" && itemType !== "TV" && itemType !== "TV_SHORT") {
                    continue;
                }
                if (selectedType === "MOVIE" && itemType !== "MOVIE") {
                    continue;
                }
                if (
                    selectedType === "OVA" &&
                    itemType !== "OVA" &&
                    itemType !== "ONA" &&
                    itemType !== "SPECIAL"
                ) {
                    continue;
                }
            }

            // Score resolution (scale 0-10)
            const rawScore = item.score ?? 0;
            const score = rawScore > 10 ? rawScore / 10 : rawScore;
            if (score <= 0) continue;

            const existing = statsMap.get(y);
            if (existing) {
                existing.scores.push(score);
                existing.titles.push(item.title);
                if (score > existing.topScore) {
                    existing.topScore = score;
                    existing.topAnime = item;
                }
            }
        }

        const result: YearStats[] = [];
        for (let y = startYear; y <= endYear; y++) {
            const data = statsMap.get(y);
            const count = data ? data.scores.length : 0;
            const avg =
                count > 0
                    ? Number((data!.scores.reduce((a, b) => a + b, 0) / count).toFixed(2))
                    : 0;
            const top = data ? Number(data.topScore.toFixed(1)) : 0;

            result.push({
                year: y,
                count,
                avgScore: avg,
                topScore: top,
                topAnime: data?.topAnime ?? null,
                titles: data ? data.titles : [],
            });
        }

        return result;
    }, [allAnime, startYear, endYear, selectedGenre, selectedType]);

    // Points that have at least some data (or interpolatable)
    const activeDataPoints = useMemo(() => {
        return yearStatsList.filter((d) => d.count > 0);
    }, [yearStatsList]);

    // SVG Chart dimensions
    const SVG_WIDTH = 920;
    const SVG_HEIGHT = 260;
    const PADDING = { top: 32, right: 36, bottom: 44, left: 44 };
    const PLOT_WIDTH = SVG_WIDTH - PADDING.left - PADDING.right;
    const PLOT_HEIGHT = SVG_HEIGHT - PADDING.top - PADDING.bottom;

    // Y-Axis Score Scale Range (e.g. 5.5 to 10.0)
    const { minY, maxY } = useMemo(() => {
        if (!activeDataPoints.length) {
            return { minY: 6.0, maxY: 10.0 };
        }
        const minAvg = Math.min(...activeDataPoints.map((d) => d.avgScore));
        const maxBest = Math.max(...activeDataPoints.map((d) => d.topScore));

        const floor = Math.max(0, Math.floor(minAvg * 2) / 2 - 0.5);
        const ceil = Math.min(10, Math.ceil(maxBest * 2) / 2 + 0.5);

        return {
            minY: Math.max(5.0, floor),
            maxY: Math.max(floor + 2, Math.min(10.0, ceil)),
        };
    }, [activeDataPoints]);

    // Coordinate scalers
    const getX = useCallback(
        (year: number) => {
            if (endYear === startYear) return PADDING.left + PLOT_WIDTH / 2;
            const ratio = (year - startYear) / (endYear - startYear);
            return PADDING.left + ratio * PLOT_WIDTH;
        },
        [startYear, endYear, PADDING.left, PLOT_WIDTH]
    );

    const getY = useCallback(
        (score: number) => {
            const clamped = Math.max(minY, Math.min(maxY, score));
            const ratio = (clamped - minY) / (maxY - minY);
            return PADDING.top + PLOT_HEIGHT - ratio * PLOT_HEIGHT;
        },
        [minY, maxY, PADDING.top, PLOT_HEIGHT]
    );

    // Compute SVG Spline Curves (Dual curves: AVG SCORE and YEAR BEST)
    const { avgLinePath, avgAreaPath, bestLinePath, pointsWithCoords } = useMemo(() => {
        if (!activeDataPoints.length) {
            return {
                avgLinePath: "",
                avgAreaPath: "",
                bestLinePath: "",
                pointsWithCoords: [],
            };
        }

        const points = activeDataPoints.map((d) => ({
            ...d,
            x: getX(d.year),
            avgY: getY(d.avgScore),
            bestY: getY(d.topScore),
        }));

        const baselineY = PADDING.top + PLOT_HEIGHT;

        // Spline builder (Catmull-Rom to Cubic Bezier)
        const buildCurve = (yAccessor: (p: typeof points[0]) => number) => {
            if (points.length === 1) {
                return `M ${points[0].x} ${yAccessor(points[0])}`;
            }

            let path = `M ${points[0].x.toFixed(2)} ${yAccessor(points[0]).toFixed(2)}`;

            for (let i = 0; i < points.length - 1; i++) {
                const p0 = i > 0 ? points[i - 1] : points[i];
                const p1 = points[i];
                const p2 = points[i + 1];
                const p3 = i !== points.length - 2 ? points[i + 2] : p2;

                const cp1x = p1.x + (p2.x - p0.x) / 6;
                const cp1y = yAccessor(p1) + (yAccessor(p2) - yAccessor(p0)) / 6;

                const cp2x = p2.x - (p3.x - p1.x) / 6;
                const cp2y = yAccessor(p2) - (yAccessor(p3) - yAccessor(p1)) / 6;

                path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${yAccessor(p2).toFixed(2)}`;
            }
            return path;
        };

        const avgPath = buildCurve((p) => p.avgY);
        const bestPath = buildCurve((p) => p.bestY);
        const avgArea = `${avgPath} L ${points[points.length - 1].x} ${baselineY} L ${points[0].x} ${baselineY} Z`;

        return {
            avgLinePath: avgPath,
            avgAreaPath: avgArea,
            bestLinePath: bestPath,
            pointsWithCoords: points,
        };
    }, [activeDataPoints, getX, getY, PADDING.top, PLOT_HEIGHT]);

    // Handle Year Selection and Load Anime for that year
    const selectYear = useCallback(
        async (
            year: number,
            genre: string = selectedGenre,
            type: AnimeTypeFilter = selectedType,
            scroll: boolean = true
        ) => {
            setSelectedYear(year);
            setShowAllYearAnime(false);

            // Filter existing loaded collection immediately
            const localMatches = allAnime
                .filter((item) => {
                    const y = item.year ?? item.startDate?.year;
                    if (y !== year) return false;

                    if (genre !== "ALL" && !item.genres.includes(genre)) {
                        return false;
                    }

                    if (type !== "ALL") {
                        const itemType = (item.type || "").toUpperCase();
                        if (type === "TV" && itemType !== "TV" && itemType !== "TV_SHORT") return false;
                        if (type === "MOVIE" && itemType !== "MOVIE") return false;
                        if (
                            type === "OVA" &&
                            itemType !== "OVA" &&
                            itemType !== "ONA" &&
                            itemType !== "SPECIAL"
                        ) {
                            return false;
                        }
                    }

                    return true;
                })
                .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

            setSelectedYearAnime(localMatches);

            // Check cache for fully fetched year items
            const cacheKey = `${year}-${genre}-${type}`;
            if (yearAnimeCache.current.has(cacheKey)) {
                setSelectedYearAnime(yearAnimeCache.current.get(cacheKey)!);
            } else {
                // Fetch from catalog to provide maximum depth for that year
                setLoadingYearAnime(localMatches.length === 0);
                try {
                    const params = new URLSearchParams();
                    params.set("seasonYear", String(year));
                    params.set("perPage", "30");
                    params.set("sort", "FAVOURITES_DESC");
                    if (genre !== "ALL") params.set("genre", genre);
                    if (type !== "ALL") params.set("format", type);

                    const res = await fetch(`/api/anime/browse?${params.toString()}`);
                    if (res.ok) {
                        const data = await res.json();
                        if (data && Array.isArray(data.anime)) {
                            // Merge and deduplicate with local
                            const combinedMap = new Map<string, Anime>();
                            for (const a of localMatches) combinedMap.set(a.id, a);
                            for (const a of data.anime as Anime[]) {
                                if (a && a.id) combinedMap.set(a.id, a);
                            }
                            const merged = Array.from(combinedMap.values()).sort(
                                (a, b) => (b.score ?? 0) - (a.score ?? 0)
                            );
                            yearAnimeCache.current.set(cacheKey, merged);
                            setSelectedYearAnime(merged);
                        }
                    }
                } catch {
                    // Fall back to localMatches
                } finally {
                    setLoadingYearAnime(false);
                }
            }

            if (scroll) {
                // Smoothly reveal collection only if it's below the visible fold
                requestAnimationFrame(() => {
                    if (collectionRef.current) {
                        const rect = collectionRef.current.getBoundingClientRect();
                        if (rect.bottom > window.innerHeight) {
                            const prefersReducedMotion =
                                typeof window !== "undefined" &&
                                window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                            collectionRef.current.scrollIntoView({
                                behavior: prefersReducedMotion ? "auto" : "smooth",
                                block: "nearest",
                            });
                        }
                    }
                });
            }
        },
        [allAnime, selectedGenre, selectedType]
    );

    // Keyboard activation handler for interactive SVG points and year ticks
    const handleKeyActivation = (e: React.KeyboardEvent, year: number) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault(); // Prevent Space from scrolling the page
            e.stopPropagation();
            selectYear(year);
        }
    };

    const handleTimeRangeChange = (range: TimeRange) => {
        setTimeRange(range);
        let start = currentYear - 9;
        const end = currentYear;
        if (range === "5Y") {
            start = currentYear - 4;
        } else if (range === "10Y") {
            start = currentYear - 9;
        } else if (range === "20Y") {
            start = currentYear - 19;
        } else if (range === "ALL") {
            const years = allAnime
                .map((a) => a.year ?? a.startDate?.year)
                .filter((y): y is number => typeof y === "number" && y > 1980);
            start = years.length ? Math.max(1995, Math.min(...years)) : currentYear - 25;
        }
        if (selectedYear !== null && (selectedYear < start || selectedYear > end)) {
            setSelectedYear(null);
            setSelectedYearAnime([]);
        }
    };

    const handleGenreChange = (newGenre: string) => {
        setSelectedGenre(newGenre);
        if (selectedYear !== null) {
            selectYear(selectedYear, newGenre, selectedType, false);
        }
    };

    const handleTypeChange = (newType: AnimeTypeFilter) => {
        setSelectedType(newType);
        if (selectedYear !== null) {
            selectYear(selectedYear, selectedGenre, newType, false);
        }
    };

    // Handle mouse move across SVG for hover tracking
    const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
        if (!svgRef.current || !activeDataPoints.length) return;
        const rect = svgRef.current.getBoundingClientRect();
        const clientX = e.clientX - rect.left;
        const ratio = Math.max(0, Math.min(1, clientX / rect.width));
        const targetX = ratio * SVG_WIDTH;

        let closest = pointsWithCoords[0];
        let minDist = Infinity;
        for (const pt of pointsWithCoords) {
            const dist = Math.abs(pt.x - targetX);
            if (dist < minDist) {
                minDist = dist;
                closest = pt;
            }
        }

        if (closest && minDist < 65) {
            setHoveredYear(closest);
        } else {
            setHoveredYear(null);
        }
    };

    const handleSvgMouseLeave = () => {
        setHoveredYear(null);
    };

    // Click anywhere on SVG to select nearest year
    const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
        if (!svgRef.current || !activeDataPoints.length) return;
        const rect = svgRef.current.getBoundingClientRect();
        const clientX = e.clientX - rect.left;
        const ratio = Math.max(0, Math.min(1, clientX / rect.width));
        const targetX = ratio * SVG_WIDTH;

        let closest = pointsWithCoords[0];
        let minDist = Infinity;
        for (const pt of pointsWithCoords) {
            const dist = Math.abs(pt.x - targetX);
            if (dist < minDist) {
                minDist = dist;
                closest = pt;
            }
        }

        if (closest) {
            selectYear(closest.year);
        }
    };

    // Y Axis Grid Steps
    const yGridTicks = useMemo(() => {
        const step = (maxY - minY) / 4;
        return Array.from({ length: 5 }, (_, i) => minY + i * step);
    }, [minY, maxY]);

    // X Axis Label Ticks
    const xYearTicks = useMemo(() => {
        const span = endYear - startYear;
        const step = span <= 5 ? 1 : span <= 10 ? 2 : span <= 20 ? 4 : 5;
        const ticks: number[] = [];
        for (let y = startYear; y <= endYear; y += step) {
            ticks.push(y);
        }
        if (ticks[ticks.length - 1] !== endYear) {
            ticks.push(endYear);
        }
        return ticks;
    }, [startYear, endYear]);

    const resetFilters = () => {
        setTimeRange("10Y");
        setSelectedGenre("ALL");
        setSelectedType("ALL");
        setSelectedYear(null);
        setSelectedYearAnime([]);
        setShowAllYearAnime(false);
        setHoveredYear(null);
    };

    // The display stats for the active tooltip: prioritize hovered, fallback to selected
    const activeTooltipStats = useMemo(() => {
        if (hoveredYear) return hoveredYear;
        if (selectedYear !== null) {
            return pointsWithCoords.find((p) => p.year === selectedYear) ?? null;
        }
        return null;
    }, [hoveredYear, selectedYear, pointsWithCoords]);

    // Clamped tooltip left percent to avoid overflowing the container horizontally
    const tooltipLeftPercent = useMemo(() => {
        if (!activeTooltipStats) return 50;
        const rawPct = (getX(activeTooltipStats.year) / SVG_WIDTH) * 100;
        return Math.max(16, Math.min(84, rawPct));
    }, [activeTooltipStats, getX]);

    // Compact list slice (initial 4 items)
    const visibleCompactAnime = useMemo(() => {
        if (showAllYearAnime) return selectedYearAnime;
        return selectedYearAnime.slice(0, 4);
    }, [selectedYearAnime, showAllYearAnime]);

    return (
        <section
            className="ratings-timeline-section"
            aria-label="Anime ratings timeline visualization"
            ref={containerRef}
        >
            <div className="ratings-timeline-container">
                {/* Technical Corner Markers */}
                <span className="section-corner corner-tl" aria-hidden="true">+</span>
                <span className="section-corner corner-tr" aria-hidden="true">+</span>
                <span className="section-corner corner-bl" aria-hidden="true">+</span>
                <span className="section-corner corner-br" aria-hidden="true">+</span>

                {/* Section Header */}
                <div className="ratings-timeline-header">
                    <div className="ratings-timeline-heading">
                        <span className="ratings-timeline-label">ANALYTICS</span>
                        <h2>RATINGS TIMELINE</h2>
                    </div>

                    <div className="timeline-header-right">
                        {/* Dual Curve Legend */}
                        <div className="timeline-legend">
                            <div className="timeline-legend-item">
                                <span className="timeline-legend-line avg-line" aria-hidden="true" />
                                <span>AVG SCORE</span>
                            </div>
                            <div className="timeline-legend-item">
                                <span className="timeline-legend-line best-line" aria-hidden="true" />
                                <span>YEAR BEST</span>
                            </div>
                        </div>

                        <span className="ratings-timeline-tag-label">
                            TOP RATED · SCORE BY YEAR
                        </span>
                    </div>
                </div>

                {/* Filter Toolbar */}
                <div className="timeline-toolbar">
                    <div className="timeline-controls-left">
                        {/* Time Range Pills */}
                        <div className="timeline-pill-group" role="group" aria-label="Time range filter">
                            {(["5Y", "10Y", "20Y", "ALL"] as TimeRange[]).map((range) => (
                                <button
                                    key={range}
                                    type="button"
                                    className={`timeline-pill ${timeRange === range ? "active" : ""}`}
                                    onClick={() => handleTimeRangeChange(range)}
                                >
                                    {range}
                                </button>
                            ))}
                        </div>

                        {/* Genre Select Dropdown */}
                        <div className="timeline-select-wrap">
                            <select
                                className="timeline-select"
                                value={selectedGenre}
                                onChange={(e) => handleGenreChange(e.target.value)}
                                aria-label="Filter by genre"
                            >
                                <option value="ALL">ALL GENRES</option>
                                {GENRES.map((g) => (
                                    <option key={g} value={g}>
                                        {g.toUpperCase()}
                                    </option>
                                ))}
                            </select>
                            <ChevronDown size={12} className="timeline-select-chevron" aria-hidden="true" />
                        </div>

                        {/* Anime Type Pills */}
                        <div className="timeline-pill-group" role="group" aria-label="Anime format filter">
                            {(["ALL", "TV", "MOVIE", "OVA"] as AnimeTypeFilter[]).map((type) => (
                                <button
                                    key={type}
                                    type="button"
                                    className={`timeline-pill ${selectedType === type ? "active" : ""}`}
                                    onClick={() => handleTypeChange(type)}
                                >
                                    {type}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Right-side Active Range Indicator */}
                    <div className="timeline-range-display">
                        <span className="timeline-range-meta">
                            {`YEAR RANGE: ${startYear} — ${endYear}`}
                        </span>
                        {(selectedGenre !== "ALL" || selectedType !== "ALL" || timeRange !== "10Y") && (
                            <button
                                type="button"
                                onClick={resetFilters}
                                className="timeline-reset-btn"
                                title="Reset all filters"
                            >
                                <RotateCcw size={11} aria-hidden="true" />
                                RESET
                            </button>
                        )}
                    </div>
                </div>

                {/* Interactive Chart Container */}
                <div className="timeline-chart-wrap">
                    {loading && !allAnime.length ? (
                        <div className="py-12">
                            <AnimeVerseLoader
                                variant="contained"
                                title="COMPUTING RATINGS"
                                subtitle="Analyzing historical broadcast and rating distributions..."
                                badge="ANIMEVERSE // TIMELINE ANALYTICS"
                            />
                        </div>
                    ) : activeDataPoints.length === 0 ? (
                        <div className="timeline-empty-state">
                            <Sparkles size={20} className="text-[#c29b68] mb-2" />
                            <p>NO ANIME DATA MATCHES THE ACTIVE FILTER SELECTION</p>
                            <button type="button" onClick={resetFilters} className="timeline-reset-action">
                                RESET FILTERS
                            </button>
                        </div>
                    ) : (
                        <div className="relative w-full">
                            <svg
                                ref={svgRef}
                                viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
                                className="timeline-svg"
                                onMouseMove={handleSvgMouseMove}
                                onMouseLeave={handleSvgMouseLeave}
                                onClick={handleSvgClick}
                            >
                                <defs>
                                    {/* Subtle Gradient Area under AVG SCORE (White fade) */}
                                    <linearGradient id="whiteAvgGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.14" />
                                        <stop offset="100%" stopColor="#ffffff" stopOpacity="0.0" />
                                    </linearGradient>

                                    {/* White Glow Filter for AVG line */}
                                    <filter id="whiteAvgGlow" x="-20%" y="-20%" width="140%" height="140%">
                                        <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="#ffffff" floodOpacity="0.45" />
                                    </filter>
                                </defs>

                                {/* Horizontal Grid Lines & Y Axis Labels */}
                                {yGridTicks.map((val) => {
                                    const y = getY(val);
                                    return (
                                        <g key={`y-grid-${val}`}>
                                            <line
                                                x1={PADDING.left}
                                                y1={y}
                                                x2={SVG_WIDTH - PADDING.right}
                                                y2={y}
                                                stroke="rgba(255, 255, 255, 0.08)"
                                                strokeDasharray="4 4"
                                            />
                                            <text
                                                x={PADDING.left - 10}
                                                y={y + 3}
                                                textAnchor="end"
                                                className="timeline-axis-text"
                                            >
                                                {val.toFixed(1)}
                                            </text>
                                        </g>
                                    );
                                })}

                                {/* X Axis Baseline */}
                                <line
                                    x1={PADDING.left}
                                    y1={PADDING.top + PLOT_HEIGHT}
                                    x2={SVG_WIDTH - PADDING.right}
                                    y2={PADDING.top + PLOT_HEIGHT}
                                    stroke="rgba(255, 255, 255, 0.15)"
                                />

                                {/* Selected Year Vertical Dotted Guide Line */}
                                {selectedYear !== null && (
                                    <g>
                                        <line
                                            x1={getX(selectedYear)}
                                            y1={PADDING.top}
                                            x2={getX(selectedYear)}
                                            y2={PADDING.top + PLOT_HEIGHT}
                                            stroke="#c29b68"
                                            strokeWidth="1.75"
                                            strokeDasharray="3 3"
                                        />
                                        <rect
                                            x={getX(selectedYear) - 22}
                                            y={PADDING.top - 18}
                                            width="44"
                                            height="16"
                                            rx="3"
                                            fill="#c29b68"
                                        />
                                        <text
                                            x={getX(selectedYear)}
                                            y={PADDING.top - 6}
                                            textAnchor="middle"
                                            fill="#0f0d0b"
                                            fontSize="9"
                                            fontWeight="800"
                                            className="font-mono"
                                        >
                                            {selectedYear}
                                        </text>
                                    </g>
                                )}

                                {/* Hover Crosshair Line (when hovering different from selected) */}
                                {hoveredYear && hoveredYear.year !== selectedYear && (
                                    <line
                                        x1={getX(hoveredYear.year)}
                                        y1={PADDING.top}
                                        x2={getX(hoveredYear.year)}
                                        y2={PADDING.top + PLOT_HEIGHT}
                                        stroke="rgba(255, 255, 255, 0.35)"
                                        strokeWidth="1.2"
                                        strokeDasharray="3 3"
                                        className="pointer-events-none"
                                    />
                                )}

                                {/* X Axis Year Labels & Clickable Ticks */}
                                {xYearTicks.map((year) => {
                                    const x = getX(year);
                                    const isSelected = selectedYear === year;
                                    return (
                                        <g
                                            key={`x-tick-${year}`}
                                            className="timeline-tick-group cursor-pointer"
                                            tabIndex={0}
                                            role="button"
                                            aria-label={`Select year ${year}`}
                                            aria-pressed={isSelected}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                selectYear(year);
                                            }}
                                            onKeyDown={(e) => handleKeyActivation(e, year)}
                                        >
                                            {/* Expanded touch target (at least 36px wide by 38px high) */}
                                            <rect
                                                x={x - 18}
                                                y={PADDING.top + PLOT_HEIGHT - 4}
                                                width={36}
                                                height={38}
                                                fill="transparent"
                                                pointerEvents="all"
                                                aria-hidden="true"
                                            />
                                            <line
                                                x1={x}
                                                y1={PADDING.top + PLOT_HEIGHT}
                                                x2={x}
                                                y2={PADDING.top + PLOT_HEIGHT + 6}
                                                stroke={isSelected ? "#c29b68" : "#2e2720"}
                                                strokeWidth={isSelected ? "2" : "1"}
                                            />
                                            <text
                                                x={x}
                                                y={PADDING.top + PLOT_HEIGHT + 20}
                                                textAnchor="middle"
                                                className={`timeline-axis-year ${
                                                    isSelected ? "timeline-axis-year-active" : ""
                                                }`}
                                            >
                                                {year}
                                            </text>
                                        </g>
                                    );
                                })}

                                {/* Subtle Area Fill beneath AVG SCORE curve */}
                                {avgAreaPath && (
                                    <path
                                        d={avgAreaPath}
                                        fill="url(#whiteAvgGradient)"
                                        className="pointer-events-none transition-all duration-300"
                                    />
                                )}

                                {/* YEAR BEST Line (Muted Sand curve) */}
                                {bestLinePath && (
                                    <path
                                        d={bestLinePath}
                                        fill="none"
                                        stroke="#a89f91"
                                        strokeWidth="1.75"
                                        className="transition-all duration-300 pointer-events-none opacity-85"
                                    />
                                )}

                                {/* AVG SCORE Line (Warm Cream curve) */}
                                {avgLinePath && (
                                    <path
                                        d={avgLinePath}
                                        fill="none"
                                        stroke="#f5f0e8"
                                        strokeWidth="2.5"
                                        className="transition-all duration-300 pointer-events-none"
                                    />
                                )}

                                {/* Interactive Data Nodes */}
                                {pointsWithCoords.map((pt) => {
                                    const isSelected = selectedYear === pt.year;
                                    const isHovered = hoveredYear?.year === pt.year;
                                    const active = isSelected || isHovered;

                                    return (
                                        <g
                                            key={`point-${pt.year}`}
                                            className="timeline-node-group cursor-pointer"
                                            tabIndex={0}
                                            role="button"
                                            aria-label={`Year ${pt.year}: Average score ${pt.avgScore.toFixed(2)}, Best score ${pt.topScore.toFixed(1)}, ${pt.count} titles`}
                                            aria-pressed={isSelected}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                selectYear(pt.year);
                                            }}
                                            onKeyDown={(e) => handleKeyActivation(e, pt.year)}
                                        >
                                            {/* Expanded touch target (36px diameter) */}
                                            <circle
                                                cx={pt.x}
                                                cy={pt.avgY}
                                                r={18}
                                                fill="transparent"
                                                pointerEvents="all"
                                                aria-hidden="true"
                                            />

                                            {/* Average Score Node (Warm Cream) */}
                                            <circle
                                                cx={pt.x}
                                                cy={pt.avgY}
                                                r={active ? 5.5 : 3}
                                                fill={active ? "#f5f0e8" : "#0f0d0b"}
                                                stroke="#f5f0e8"
                                                strokeWidth={active ? 2.5 : 1.5}
                                                className="transition-all duration-150"
                                            />

                                            {/* Year Best Node (Muted Sand) */}
                                            <circle
                                                cx={pt.x}
                                                cy={pt.bestY}
                                                r={active ? 4.5 : 2.5}
                                                fill={active ? "#a89f91" : "#0f0d0b"}
                                                stroke="#a89f91"
                                                strokeWidth={active ? 2 : 1.5}
                                                className="transition-all duration-150"
                                            />

                                            {/* Selected Ring */}
                                            {isSelected && (
                                                <circle
                                                    cx={pt.x}
                                                    cy={pt.avgY}
                                                    r={10}
                                                    fill="none"
                                                    stroke="#c29b68"
                                                    strokeWidth="1.5"
                                                    strokeDasharray="2 2"
                                                />
                                            )}
                                        </g>
                                    );
                                })}
                            </svg>

                            {/* Floating Tooltip Card */}
                            {activeTooltipStats && (
                                <div
                                    className="timeline-tooltip"
                                    style={{
                                        left: `${tooltipLeftPercent}%`,
                                        top: `${(getY(activeTooltipStats.avgScore) / SVG_HEIGHT) * 100}%`,
                                    }}
                                >
                                    <div className="timeline-tooltip-header">
                                        <span className="timeline-tooltip-year">
                                            {`YEAR ${activeTooltipStats.year}`}
                                        </span>
                                        <span className="timeline-tooltip-count">
                                            {`${activeTooltipStats.count} ANIME`}
                                        </span>
                                    </div>

                                    <div className="timeline-tooltip-body">
                                        <div className="timeline-tooltip-score-row">
                                            <span className="timeline-tooltip-score-label">AVG SCORE:</span>
                                            <strong className="timeline-tooltip-score-val text-white">
                                                {activeTooltipStats.avgScore.toFixed(2)}
                                                <span className="text-white/40 font-normal"> / 10</span>
                                            </strong>
                                        </div>

                                        <div className="timeline-tooltip-score-row">
                                            <span className="timeline-tooltip-score-label">YEAR BEST:</span>
                                            <strong className="timeline-tooltip-score-val text-slate-300">
                                                {activeTooltipStats.topScore.toFixed(1)}
                                                <span className="text-white/40 font-normal"> / 10</span>
                                            </strong>
                                        </div>

                                        {activeTooltipStats.topAnime && (
                                            <div className="timeline-tooltip-top-entry">
                                                {activeTooltipStats.topAnime.poster && (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img
                                                        src={activeTooltipStats.topAnime.poster}
                                                        alt=""
                                                        className="timeline-tooltip-thumb"
                                                    />
                                                )}
                                                <div className="timeline-tooltip-anime-info">
                                                    <span className="timeline-tooltip-lead">TOP RATED:</span>
                                                    <Link
                                                        href={`/anime/${activeTooltipStats.topAnime.id}`}
                                                        className="timeline-tooltip-title"
                                                    >
                                                        {activeTooltipStats.topAnime.title}
                                                    </Link>
                                                    <span className="timeline-tooltip-rating-badge">
                                                        ★ {activeTooltipStats.topScore.toFixed(1)}
                                                    </span>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Footer Insight Note */}
                <div className="timeline-footer">
                    <span className="timeline-footer-note">
                        METRIC: DUAL-METRIC CURVE (AVG SCORE & YEAR BEST) · CLICK ANY YEAR TO EXPLORE TITLES
                    </span>
                    <span className="timeline-footer-status">
                        {selectedYear !== null
                            ? `SELECTED: YEAR ${selectedYear} (${selectedYearAnime.length} TITLES)`
                            : `TIMELINE: ${activeDataPoints.length} ACTIVE YEARS`}
                    </span>
                </div>

                {/* =========================================================
                    DYNAMIC SELECTED YEAR ANIME COLLECTION (Below Chart)
                    Compact Horizontal List Layout
                   ========================================================= */}
                {selectedYear === null ? (
                    <div className="timeline-prompt-banner">
                        <span className="timeline-prompt-bullet">■</span>
                        <span className="timeline-prompt-text">
                            {"SELECT A YEAR ON THE TIMELINE TO EXPLORE ANIME"}
                        </span>
                    </div>
                ) : (
                    <div className="timeline-year-collection" ref={collectionRef}>
                        <div className="timeline-year-header">
                            <div className="timeline-year-title-wrap">
                                <span className="timeline-year-bullet">■</span>
                                <h3 className="timeline-year-title">
                                    {`YEAR_${selectedYear}`}
                                </h3>
                                <span className="timeline-year-count">
                                    {`· ${selectedYearAnime.length} TITLE${selectedYearAnime.length === 1 ? "" : "S"}`}
                                </span>
                            </div>

                            {selectedGenre !== "ALL" || selectedType !== "ALL" ? (
                                <span className="timeline-year-filter-tag">
                                    {`FILTERED: ${selectedGenre !== "ALL" ? selectedGenre.toUpperCase() : ""}${
                                        selectedGenre !== "ALL" && selectedType !== "ALL" ? " · " : ""
                                    }${selectedType !== "ALL" ? selectedType : ""}`}
                                </span>
                            ) : null}
                        </div>

                        {loadingYearAnime ? (
                            <div className="py-8 flex flex-col items-center justify-center">
                                <AnimeVerseLoader
                                    variant="inline"
                                    size="md"
                                    title={`RETRIEVING ANIME TITLES RELEASED IN ${selectedYear}...`}
                                />
                            </div>
                        ) : selectedYearAnime.length === 0 ? (
                            <div className="timeline-year-empty">
                                <p>{`NO ANIME FOUND FOR YEAR ${selectedYear} MATCHING ACTIVE FILTERS`}</p>
                            </div>
                        ) : (
                            <>
                                <div className="timeline-compact-list" role="list">
                                    {visibleCompactAnime.map((item) => (
                                        <div
                                            key={`${selectedYear}-${item.id}`}
                                            className="timeline-compact-item"
                                            role="listitem"
                                        >
                                            {/* Small Poster Thumbnail (approx 60px wide) */}
                                            <Link
                                                href={`/anime/${item.id}`}
                                                className="timeline-compact-thumb-link"
                                                tabIndex={-1}
                                                aria-hidden="true"
                                                onClick={() => {
                                                    seedAnimePreview({
                                                        id: item.id,
                                                        title: item.title,
                                                        poster: item.poster,
                                                    });
                                                }}
                                            >
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img
                                                    src={item.poster || "/images/placeholder.png"}
                                                    alt={item.title}
                                                    className="timeline-compact-thumb"
                                                    loading="lazy"
                                                />
                                            </Link>

                                            {/* Details (Title, Format, Year, Score, Episodes) */}
                                            <div className="timeline-compact-details">
                                                <Link
                                                    href={`/anime/${item.id}`}
                                                    className="timeline-compact-title"
                                                    title={item.title}
                                                    onClick={() => {
                                                        seedAnimePreview({
                                                            id: item.id,
                                                            title: item.title,
                                                            poster: item.poster,
                                                        });
                                                    }}
                                                >
                                                    {item.title}
                                                </Link>

                                                <div className="timeline-compact-meta-row">
                                                    <span className="timeline-compact-tag format">
                                                        {item.type || "TV"}
                                                    </span>
                                                    <span className="timeline-compact-tag year">
                                                        {item.year ?? selectedYear}
                                                    </span>
                                                    {item.episodes ? (
                                                        <span className="timeline-compact-tag eps">
                                                            {`${item.episodes} EP${item.episodes > 1 ? "S" : ""}`}
                                                        </span>
                                                    ) : null}
                                                    {item.score ? (
                                                        <span className="timeline-compact-score">
                                                            ★ {item.score.toFixed(1)}
                                                        </span>
                                                    ) : null}
                                                </div>
                                            </div>

                                            {/* Compact WATCH Button */}
                                            <div className="timeline-compact-action">
                                                <Link
                                                    href={`/anime/${item.id}/watch`}
                                                    className="timeline-compact-watch-btn"
                                                    aria-label={`Watch ${item.title}`}
                                                >
                                                    <Play size={10} className="fill-current" aria-hidden="true" />
                                                    <span>WATCH</span>
                                                </Link>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Compact Show More / Show Less control */}
                                {selectedYearAnime.length > 4 && (
                                    <div className="timeline-compact-expand-wrap">
                                        <button
                                            type="button"
                                            onClick={() => setShowAllYearAnime(!showAllYearAnime)}
                                            className="timeline-compact-expand-btn"
                                        >
                                            {showAllYearAnime ? (
                                                <>
                                                    <ChevronUp size={12} aria-hidden="true" />
                                                    <span>SHOW LESS</span>
                                                </>
                                            ) : (
                                                <>
                                                    <ChevronDown size={12} aria-hidden="true" />
                                                    <span>{`SHOW MORE (+${selectedYearAnime.length - 4} TITLES)`}</span>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                )}
            </div>
        </section>
    );
}
