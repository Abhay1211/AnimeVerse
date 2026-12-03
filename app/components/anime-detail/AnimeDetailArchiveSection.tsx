"use client";

import Link from "next/link";
import Image from "next/image";
import { useMemo } from "react";
import {
    Calendar,
    CheckCircle2,
    Compass,
    Film,
    Layers,
    Tv,
} from "lucide-react";
import type { Anime, AnimeRelatedMedia, WatchSeason } from "../../data/anime";

export type ArchiveInstallment = {
    id: string;
    title: string;
    poster: string;
    format: string;
    year: number | null;
    relationType: string;
    episodeCount: number | null;
    isCurrent: boolean;
    seasonNumber?: number;
    label: string;
};

const RELATION_ORDER_PRIORITY: Record<string, number> = {
    PARENT: 1,
    PREQUEL: 2,
    CURRENT: 3,
    SEQUEL: 4,
    SIDE_STORY: 5,
    SPIN_OFF: 6,
    ALTERNATIVE: 7,
    SUMMARY: 8,
    COMPILATION: 9,
    OTHER: 10,
};

function formatRelationLabel(type: string): string {
    switch (type.toUpperCase()) {
        case "CURRENT":
            return "Current Title";
        case "PREQUEL":
            return "Prequel";
        case "SEQUEL":
            return "Sequel";
        case "PARENT":
            return "Parent Story";
        case "SIDE_STORY":
            return "Side Story";
        case "SPIN_OFF":
            return "Spin-Off";
        case "ALTERNATIVE":
            return "Alternate Setting";
        case "SUMMARY":
            return "Summary Recap";
        case "COMPILATION":
            return "Compilation";
        case "CHARACTER":
            return "Crossover Special";
        case "CONTAINS":
            return "Collection / Omnibus";
        default:
            return type
                .toLowerCase()
                .split("_")
                .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                .join(" ");
    }
}

export type AnimeDetailArchiveSectionProps = {
    anime: Anime;
    seasons: WatchSeason[];
    relatedMedia: AnimeRelatedMedia[];
};

export default function AnimeDetailArchiveSection({
    anime,
    seasons,
    relatedMedia,
}: AnimeDetailArchiveSectionProps) {
    const installments = useMemo(() => {
        const list: ArchiveInstallment[] = [];
        const seenIds = new Set<string>();

        // 1. Add current entry
        list.push({
            id: anime.id,
            title: anime.title,
            poster: anime.poster,
            format: (anime.type || "TV").toUpperCase(),
            year: anime.year ?? anime.startDate?.year ?? null,
            relationType: "CURRENT",
            episodeCount: anime.episodes ?? null,
            isCurrent: true,
            label: "Current Entry",
        });
        seenIds.add(anime.id);

        // 2. Add seasons from season structure
        for (const season of seasons) {
            if (seenIds.has(season.id)) {
                // If it's the current entry, update its seasonNumber
                const existing = list.find((i) => i.id === season.id);
                if (existing) {
                    existing.seasonNumber = season.seasonNumber;
                    existing.label = season.label;
                }
                continue;
            }

            seenIds.add(season.id);
            // Find relation info in relatedMedia if available
            const relation = relatedMedia.find((r) => r.id === season.id);
            list.push({
                id: season.id,
                title: season.title,
                poster: relation?.poster || anime.poster,
                format: season.format || "TV",
                year: relation?.seasonYear ?? null,
                relationType: relation?.relationType || (season.seasonNumber < (list[0].seasonNumber ?? 1) ? "PREQUEL" : "SEQUEL"),
                episodeCount: season.episodeCount ?? relation?.episodes ?? null,
                isCurrent: false,
                seasonNumber: season.seasonNumber,
                label: season.label,
            });
        }

        // 3. Add audiovisual franchise entries from relatedMedia (Movies, OVAs, Specials, Side Stories)
        for (const rel of relatedMedia) {
            if (seenIds.has(rel.id)) continue;

            const format = (rel.type || "").toUpperCase();
            // Exclude non-audiovisual entries (Manga, Novel) which belong in Related Works
            if (format === "MANGA" || format === "NOVEL" || rel.relationType === "ADAPTATION" || rel.relationType === "SOURCE") {
                continue;
            }

            seenIds.add(rel.id);
            list.push({
                id: rel.id,
                title: rel.title,
                poster: rel.poster || anime.poster,
                format: format || "TV",
                year: rel.seasonYear ?? null,
                relationType: rel.relationType || "OTHER",
                episodeCount: rel.episodes ?? (format === "MOVIE" ? 1 : null),
                isCurrent: false,
                label: formatRelationLabel(rel.relationType),
            });
        }

        // Sort chronologically: by year, then relation priority
        list.sort((a, b) => {
            if (a.year != null && b.year != null && a.year !== b.year) {
                return a.year - b.year;
            }
            if (a.seasonNumber != null && b.seasonNumber != null && a.seasonNumber !== b.seasonNumber) {
                return a.seasonNumber - b.seasonNumber;
            }
            const pA = RELATION_ORDER_PRIORITY[a.relationType] ?? 99;
            const pB = RELATION_ORDER_PRIORITY[b.relationType] ?? 99;
            if (pA !== pB) return pA - pB;
            return a.title.localeCompare(b.title);
        });

        return list;
    }, [anime, seasons, relatedMedia]);

    const isStandalone = installments.length <= 1;

    return (
        <section id="archive" className="anime-detail-dossier-section">
            <div className="anime-detail-section-heading">
                <span>CANONICAL CHRONOLOGY</span>
                <h2>Franchise Archive</h2>
            </div>

            {isStandalone ? (
                <div className="anime-archive-empty">
                    <Compass size={22} className="text-[#c29b68]" aria-hidden="true" />
                    <p>
                        This title is a standalone {anime.type === "MOVIE" ? "theatrical feature" : "release"}. No prior prequels, direct sequels, or franchise installments are indexed in the archival registry.
                    </p>
                </div>
            ) : (
                <div className="anime-archive-container">
                    <div className="anime-archive-timeline-header">
                        <span className="anime-archive-count">
                            {installments.length} Audiovisual {installments.length === 1 ? "Entry" : "Entries"} Indexed
                        </span>
                        <span className="anime-archive-chronology-tag">
                            Franchise Chronology
                        </span>
                    </div>

                    <div className="anime-archive-grid">
                        {installments.map((inst, index) => {
                            const isMovie = inst.format === "MOVIE";
                            const relationLabel = inst.isCurrent
                                ? "Current Title"
                                : formatRelationLabel(inst.relationType);

                            const cardContent = (
                                <>
                                    <div className="anime-archive-poster-wrap">
                                        <Image
                                            src={inst.poster}
                                            alt={inst.title}
                                            width={72}
                                            height={96}
                                            className="anime-archive-poster"
                                            loading="lazy"
                                        />
                                        <span className="anime-archive-index-badge">
                                            #{String(index + 1).padStart(2, "0")}
                                        </span>
                                    </div>

                                    <div className="anime-archive-info">
                                        <div className="anime-archive-badge-row">
                                            <span
                                                className={`anime-archive-relation-badge ${
                                                    inst.isCurrent ? "is-current" : ""
                                                }`}
                                            >
                                                {inst.isCurrent && (
                                                    <CheckCircle2 size={10} aria-hidden="true" />
                                                )}
                                                {relationLabel}
                                            </span>

                                            {inst.label && !inst.isCurrent && inst.seasonNumber && (
                                                <span className="anime-archive-season-tag">
                                                    {inst.label}
                                                </span>
                                            )}
                                        </div>

                                        <h3 className="anime-archive-title" title={inst.title}>
                                            {inst.title}
                                        </h3>

                                        <div className="anime-archive-meta-row">
                                            <span className="anime-archive-chip">
                                                {isMovie ? (
                                                    <Film size={11} aria-hidden="true" />
                                                ) : (
                                                    <Tv size={11} aria-hidden="true" />
                                                )}
                                                <span>{inst.format}</span>
                                            </span>

                                            {inst.year && (
                                                <span className="anime-archive-chip">
                                                    <Calendar size={11} aria-hidden="true" />
                                                    <span>{inst.year}</span>
                                                </span>
                                            )}

                                            {!isMovie && (
                                                <span className="anime-archive-chip">
                                                    <Layers size={11} aria-hidden="true" />
                                                    <span>
                                                        {inst.episodeCount != null && inst.episodeCount > 0
                                                            ? `${inst.episodeCount} eps`
                                                            : "TBA"}
                                                    </span>
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </>
                            );

                            return inst.isCurrent ? (
                                <div
                                    key={inst.id}
                                    className="anime-archive-card is-active-entry"
                                    aria-current="true"
                                >
                                    {cardContent}
                                </div>
                            ) : (
                                <Link
                                    key={inst.id}
                                    href={`/anime/${inst.id}`}
                                    className="anime-archive-card hoverable"
                                    title={`View ${inst.title}`}
                                >
                                    {cardContent}
                                </Link>
                            );
                        })}
                    </div>
                </div>
            )}
        </section>
    );
}

