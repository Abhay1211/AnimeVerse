import Image from "next/image";
import Link from "next/link";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useMemo, useState } from "react";
import type { Anime, WatchStructure } from "../../data/anime";
import AnimeDetailStats from "./AnimeDetailStats";

export interface AnimeDetailOverviewTabProps {
    anime: Anime;
    watchStructure: WatchStructure | null;
    totalSeasons: number | null;
    displayStudios: string[];
    timeLeft: number | null;
}

export default function AnimeDetailOverviewTab({
    anime,
    watchStructure,
    totalSeasons,
    displayStudios,
    timeLeft,
}: AnimeDetailOverviewTabProps) {
    const [synopsisExpanded, setSynopsisExpanded] = useState(false);
    const isSynopsisLong = (anime.description?.length ?? 0) > 350;

    const nextSeasons = useMemo(() => {
        if (!anime) return [];
        const results: {
            id: string;
            title: string;
            poster: string;
            format: string;
            year: number | null;
            episodes: number | null;
            label: string;
        }[] = [];
        const seenIds = new Set<string>([anime.id]);

        if (watchStructure?.seasons?.length) {
            const currentIndex = watchStructure.seasons.findIndex((s) => s.isCurrent);
            if (currentIndex !== -1) {
                const futureSeasons = watchStructure.seasons.slice(currentIndex + 1);
                for (const s of futureSeasons) {
                    seenIds.add(s.id);
                    const rel = anime.relatedMedia.find((r) => r.id === s.id);
                    results.push({
                        id: s.id,
                        title: s.title,
                        poster: rel?.poster || anime.poster,
                        format: s.format || "TV",
                        year: rel?.seasonYear ?? null,
                        episodes: s.episodeCount ?? rel?.episodes ?? null,
                        label: s.label || "Next Season",
                    });
                }
            }
        }

        for (const rel of anime.relatedMedia) {
            if (seenIds.has(rel.id)) continue;
            if (rel.relationType === "SEQUEL") {
                seenIds.add(rel.id);
                results.push({
                    id: rel.id,
                    title: rel.title,
                    poster: rel.poster || anime.poster,
                    format: (rel.type || "TV").toUpperCase(),
                    year: rel.seasonYear ?? null,
                    episodes: rel.episodes ?? null,
                    label: "Direct Sequel",
                });
            }
        }

        return results;
    }, [anime, watchStructure]);

    return (
        <div className="anime-detail-overview-grid">
            {/* MAIN / LEFT COLUMN */}
            <div className="anime-detail-overview-main">
                {/* SYNOPSIS CARD */}
                <div className="anime-detail-synopsis-card">
                    <div className="anime-detail-section-heading">
                        <span>STORYLINE</span>
                        <h3>Synopsis</h3>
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

                {/* NEXT SEASONS / INSTALLMENTS (Strictly inside Overview Tab) */}
                <div className="anime-detail-next-seasons-card">
                    <div className="anime-detail-section-heading">
                        <span>CANONICAL CONTINUATION</span>
                        <h3>Next Seasons &amp; Installments</h3>
                    </div>

                    {nextSeasons.length > 0 ? (
                        <div className="anime-detail-next-seasons-grid">
                            {nextSeasons.map((item) => (
                                <Link
                                    key={item.id}
                                    href={`/anime/${item.id}`}
                                    className="anime-detail-next-season-item"
                                >
                                    <div className="anime-detail-next-season-poster">
                                        {item.poster ? (
                                            <Image
                                                src={item.poster}
                                                alt={item.title}
                                                fill
                                                sizes="54px"
                                                className="object-cover"
                                            />
                                        ) : (
                                            <div className="w-full h-full bg-[#1e1a16] flex items-center justify-center text-[#6e665b] text-xs font-mono">
                                                N/A
                                            </div>
                                        )}
                                        {item.format && (
                                            <span className="anime-detail-next-season-badge">
                                                {item.format}
                                            </span>
                                        )}
                                    </div>
                                    <div className="anime-detail-next-season-info">
                                        <span className="anime-detail-next-season-tag">
                                            {item.label}
                                        </span>
                                        <h4
                                            className="anime-detail-next-season-title"
                                            title={item.title}
                                        >
                                            {item.title}
                                        </h4>
                                        <div className="anime-detail-next-season-meta">
                                            {item.year && <span>{item.year}</span>}
                                            {item.year && item.episodes && <span>•</span>}
                                            {item.episodes && <span>{item.episodes} eps</span>}
                                        </div>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    ) : (
                        <div className="anime-detail-next-seasons-empty">
                            <p className="text-xs text-[#a89f91] font-mono m-0">
                                This chronicle has concluded or no upcoming sequels are officially announced in the archive.
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* SIDEBAR / RIGHT COLUMN: CURATOR'S DOSSIER */}
            <aside className="anime-detail-overview-sidebar">
                <AnimeDetailStats
                    anime={anime}
                    totalSeasons={totalSeasons}
                    displayStudios={displayStudios}
                    timeLeft={timeLeft}
                />
            </aside>
        </div>
    );
}

