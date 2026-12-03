import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ChevronDown, ChevronUp, Film } from "lucide-react";
import { Fragment, useMemo, useState, type ReactNode } from "react";
import type { Anime, WatchStructure } from "../../data/anime";
import {
    splitSynopsisParagraphNodes,
    type SynopsisNode,
} from "../../lib/synopsis";
import AnimeDetailStats from "./AnimeDetailStats";

export interface AnimeDetailOverviewTabProps {
    anime: Anime;
    watchStructure: WatchStructure | null;
    totalSeasons: number | null;
    displayStudios: string[];
    timeLeft: number | null;
}

type ContinuationInstallment = {
    id: string;
    title: string;
    poster: string | null;
    format: string;
    year: number | null;
    episodes: number | null;
    badgeLabel: string;
    kindClass: string;
};

function renderSynopsisNodes(nodes: SynopsisNode[], keyPrefix: string): ReactNode[] {
    return nodes.map((node, idx) => {
        const key = `${keyPrefix}-${idx}`;
        if (node.type === "text") {
            return <Fragment key={key}>{node.text}</Fragment>;
        }
        if (node.type === "br") {
            return <br key={key} />;
        }
        const Tag = node.tag;
        return <Tag key={key}>{renderSynopsisNodes(node.children, key)}</Tag>;
    });
}

function classifyInstallment(
    format: string,
    relationType: string | null,
    seasonLabel: string | null
): { badgeLabel: string; kindClass: string } {
    const upperFormat = format.toUpperCase();
    if (seasonLabel) {
        return { badgeLabel: seasonLabel, kindClass: "is-season" };
    }
    if (upperFormat === "MOVIE") {
        return {
            badgeLabel: relationType === "SEQUEL" ? "Sequel Film" : "Feature Film",
            kindClass: "is-movie",
        };
    }
    if (upperFormat === "OVA" || upperFormat === "ONA" || upperFormat === "SPECIAL") {
        return { badgeLabel: upperFormat, kindClass: "is-special" };
    }
    if (relationType === "PREQUEL") {
        return { badgeLabel: "Prequel", kindClass: "is-prequel" };
    }
    if (relationType === "SEQUEL") {
        return { badgeLabel: "Direct Sequel", kindClass: "is-sequel" };
    }
    return { badgeLabel: upperFormat || "Installment", kindClass: "is-season" };
}

export default function AnimeDetailOverviewTab({
    anime,
    watchStructure,
    totalSeasons,
    displayStudios,
    timeLeft,
}: AnimeDetailOverviewTabProps) {
    const [synopsisExpanded, setSynopsisExpanded] = useState(false);
    const [failedPosterIds, setFailedPosterIds] = useState<Set<string>>(
        () => new Set()
    );

    const synopsisParagraphs = useMemo(
        () => splitSynopsisParagraphNodes(anime.description),
        [anime.description]
    );
    const isSynopsisLong =
        (anime.description?.length ?? 0) > 350 || synopsisParagraphs.length > 2;

    const nextSeasons = useMemo(() => {
        if (!anime) return [];
        const results: ContinuationInstallment[] = [];
        const seenIds = new Set<string>([anime.id]);

        if (watchStructure?.seasons?.length) {
            const currentIndex = watchStructure.seasons.findIndex((s) => s.isCurrent);
            if (currentIndex !== -1) {
                const futureSeasons = watchStructure.seasons.slice(currentIndex + 1);
                for (const s of futureSeasons) {
                    seenIds.add(s.id);
                    const rel = anime.relatedMedia.find((r) => r.id === s.id);
                    const format = (s.format || rel?.type || "TV").toUpperCase();
                    const { badgeLabel, kindClass } = classifyInstallment(
                        format,
                        rel?.relationType ?? null,
                        s.label || null
                    );
                    results.push({
                        id: s.id,
                        title: s.title,
                        poster: rel?.poster || null,
                        format,
                        year: rel?.seasonYear ?? null,
                        episodes: s.episodeCount ?? rel?.episodes ?? null,
                        badgeLabel,
                        kindClass,
                    });
                }
            }
        }

        for (const rel of anime.relatedMedia) {
            if (seenIds.has(rel.id)) continue;
            if (rel.relationType === "SEQUEL") {
                seenIds.add(rel.id);
                const format = (rel.type || "TV").toUpperCase();
                const { badgeLabel, kindClass } = classifyInstallment(
                    format,
                    rel.relationType,
                    null
                );
                results.push({
                    id: rel.id,
                    title: rel.title,
                    poster: rel.poster || null,
                    format,
                    year: rel.seasonYear ?? null,
                    episodes: rel.episodes ?? null,
                    badgeLabel,
                    kindClass,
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
                        <h2>Synopsis</h2>
                    </div>

                    {synopsisParagraphs.length > 0 ? (
                        <>
                            <div
                                className={`anime-detail-synopsis-body${
                                    !synopsisExpanded && isSynopsisLong
                                        ? " is-collapsed"
                                        : ""
                                }`}
                            >
                                <div className="anime-detail-synopsis-prose">
                                    {synopsisParagraphs.map((nodes, index) => (
                                        <p key={index}>
                                            {renderSynopsisNodes(nodes, `p-${index}`)}
                                        </p>
                                    ))}
                                </div>
                            </div>

                            {isSynopsisLong && (
                                <div className="anime-detail-synopsis-footer">
                                    <button
                                        type="button"
                                        className="anime-detail-synopsis-toggle"
                                        aria-expanded={synopsisExpanded}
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
                                </div>
                            )}
                        </>
                    ) : (
                        <p className="anime-detail-synopsis-empty">
                            No synopsis is currently archived for this entry.
                        </p>
                    )}
                </div>

                {/* NEXT SEASONS / INSTALLMENTS (Strictly inside Overview Tab) */}
                <div className="anime-detail-next-seasons-card">
                    <div className="anime-detail-next-seasons-header">
                        <div className="anime-detail-section-heading">
                            <span>CANONICAL CONTINUATION</span>
                            <h2>Next Seasons &amp; Installments</h2>
                        </div>
                        {nextSeasons.length > 0 && (
                            <span className="anime-detail-next-seasons-count">
                                {String(nextSeasons.length).padStart(2, "0")}{" "}
                                {nextSeasons.length === 1 ? "ENTRY" : "ENTRIES"}
                            </span>
                        )}
                    </div>

                    {nextSeasons.length > 0 ? (
                        <div className="anime-detail-next-seasons-grid">
                            {nextSeasons.map((item, index) => {
                                const showPoster =
                                    Boolean(item.poster) && !failedPosterIds.has(item.id);
                                return (
                                    <Link
                                        key={item.id}
                                        href={`/anime/${item.id}`}
                                        className="anime-detail-next-season-item"
                                    >
                                        <div className="anime-detail-next-season-poster">
                                            {showPoster ? (
                                                <Image
                                                    src={item.poster!}
                                                    alt={item.title}
                                                    fill
                                                    sizes="80px"
                                                    className="anime-detail-next-season-poster-img object-cover"
                                                    onError={() => {
                                                        setFailedPosterIds((prev) => {
                                                            const nextSet = new Set(prev);
                                                            nextSet.add(item.id);
                                                            return nextSet;
                                                        });
                                                    }}
                                                />
                                            ) : (
                                                <div className="anime-detail-next-season-fallback">
                                                    <Film size={16} aria-hidden="true" />
                                                    <span>{item.format || "ARCHIVE"}</span>
                                                </div>
                                            )}
                                            <span
                                                className="anime-detail-next-season-seq"
                                                aria-hidden="true"
                                            >
                                                {String(index + 1).padStart(2, "0")}
                                            </span>
                                        </div>

                                        <div className="anime-detail-next-season-info">
                                            <div className="anime-detail-next-season-top-row">
                                                <span
                                                    className={`anime-detail-next-season-tag ${item.kindClass}`}
                                                >
                                                    {item.badgeLabel}
                                                </span>
                                                {item.format && (
                                                    <span className="anime-detail-next-season-format">
                                                        {item.format}
                                                    </span>
                                                )}
                                            </div>

                                            <h3
                                                className="anime-detail-next-season-title"
                                                title={item.title}
                                            >
                                                {item.title}
                                            </h3>

                                            <div className="anime-detail-next-season-footer">
                                                <div className="anime-detail-next-season-meta">
                                                    {item.year && <span>{item.year}</span>}
                                                    {item.year && item.episodes && (
                                                        <span aria-hidden="true">·</span>
                                                    )}
                                                    {item.episodes && (
                                                        <span>{item.episodes} EP</span>
                                                    )}
                                                </div>
                                                <ArrowUpRight
                                                    size={14}
                                                    className="anime-detail-next-season-arrow"
                                                    aria-hidden="true"
                                                />
                                            </div>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="anime-detail-next-seasons-empty">
                            <p className="text-xs text-[#a89f91] font-mono m-0 leading-relaxed">
                                This chronicle has concluded or no subsequent installments are recorded in the archive.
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

