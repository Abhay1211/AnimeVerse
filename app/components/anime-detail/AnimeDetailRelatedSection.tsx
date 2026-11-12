"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef } from "react";
import {
    BookOpen,
    ChevronLeft,
    ChevronRight,
    Compass,
    Sparkles,
} from "lucide-react";
import AnimeCard from "../AnimeCard";
import type { Anime, AnimeRecommendation, AnimeRelatedMedia } from "../../data/anime";

function formatRelationLabel(type: string): string {
    switch (type.toUpperCase()) {
        case "ADAPTATION":
            return "Original Manga / Light Novel";
        case "SOURCE":
            return "Source Material";
        case "SPIN_OFF":
            return "Spin-Off Story";
        case "SIDE_STORY":
            return "Side Story";
        case "ALTERNATIVE":
            return "Alternative Setting";
        case "CHARACTER":
            return "Character Story";
        case "OTHER":
            return "Related Work";
        default:
            return type
                .toLowerCase()
                .split("_")
                .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                .join(" ");
    }
}

export type AnimeDetailRelatedSectionProps = {
    anime: Anime;
    relatedMedia: AnimeRelatedMedia[];
    recommendations: AnimeRecommendation[];
};

export default function AnimeDetailRelatedSection({
    anime,
    relatedMedia,
    recommendations,
}: AnimeDetailRelatedSectionProps) {
    const scrollerRef = useRef<HTMLDivElement>(null);

    const scrollRail = (direction: "left" | "right") => {
        scrollerRef.current?.scrollBy({
            left: direction === "left" ? -400 : 400,
            behavior: "smooth",
        });
    };

    // Filter related media for adaptations, manga/novels, spin-offs, and alternative works
    const extendedWorks = relatedMedia.filter((item) => {
        const format = (item.type || "").toUpperCase();
        const rel = item.relationType.toUpperCase();
        return (
            format === "MANGA" ||
            format === "NOVEL" ||
            rel === "ADAPTATION" ||
            rel === "SOURCE" ||
            rel === "SPIN_OFF" ||
            rel === "ALTERNATIVE" ||
            rel === "SIDE_STORY" ||
            rel === "CHARACTER"
        );
    });

    const hasExtendedWorks = extendedWorks.length > 0;
    const hasRecommendations = recommendations.length > 0;
    const isCompletelyEmpty = !hasExtendedWorks && !hasRecommendations;

    return (
        <section id="related" className="anime-detail-dossier-section pb-24">
            <div className="anime-detail-section-heading">
                <span>EXTENDED UNIVERSE &amp; DISCOVERY</span>
                <h3>Related Anime &amp; Recommendations</h3>
            </div>

            {isCompletelyEmpty ? (
                <div className="anime-archive-empty">
                    <Compass size={22} className="text-[#c29b68]" aria-hidden="true" />
                    <p>No related works or community recommendations currently indexed for this entry.</p>
                </div>
            ) : (
                <div className="flex flex-col gap-10">
                    {/* GROUP 1: EXTENDED WORKS & ADAPTATIONS */}
                    {hasExtendedWorks && (
                        <div className="anime-related-group">
                            <div className="anime-related-group-header">
                                <BookOpen size={14} className="text-[#c29b68]" aria-hidden="true" />
                                <h4>Adaptations &amp; Extended Universe</h4>
                            </div>

                            <div className="anime-related-media-grid">
                                {extendedWorks.map((item) => {
                                    const isMangaOrNovel =
                                        item.type === "MANGA" || item.type === "NOVEL";

                                    const cardBody = (
                                        <>
                                            <Image
                                                src={item.poster}
                                                alt={item.title}
                                                width={96}
                                                height={128}
                                                className="anime-related-poster"
                                                loading="lazy"
                                            />

                                            <div className="anime-related-media-info">
                                                <span className="anime-related-media-relation">
                                                    {formatRelationLabel(item.relationType)}
                                                </span>

                                                <strong title={item.title}>
                                                    {item.title}
                                                </strong>

                                                <div className="anime-related-media-meta">
                                                    <span>{item.type}</span>
                                                    {item.seasonYear && (
                                                        <span>{item.seasonYear}</span>
                                                    )}
                                                    {item.episodes && (
                                                        <span>{item.episodes} EPS</span>
                                                    )}
                                                </div>
                                            </div>
                                        </>
                                    );

                                    // Manga / Novel are not watchable in the player — keep visible but not interactive
                                    if (isMangaOrNovel) {
                                        return (
                                            <div
                                                key={`${item.id}-${item.relationType}`}
                                                className="anime-related-media-card is-disabled"
                                            >
                                                {cardBody}
                                            </div>
                                        );
                                    }

                                    return (
                                        <Link
                                            key={`${item.id}-${item.relationType}`}
                                            href={`/anime/${item.id}`}
                                            className="anime-related-media-card"
                                        >
                                            {cardBody}
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* GROUP 2: CURATOR'S RECOMMENDATIONS */}
                    {hasRecommendations && (
                        <div className="anime-related-group">
                            <div className="row-heading">
                                <div className="flex items-center gap-2">
                                    <Sparkles size={14} className="text-[#c29b68]" aria-hidden="true" />
                                    <h4 className="font-mono text-sm font-bold tracking-wider uppercase text-[#f5f0e8]">
                                        Curator&rsquo;s Recommendations
                                    </h4>
                                </div>

                                {anime.genres && anime.genres.length > 0 && (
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
                                )}
                            </div>

                            <div className="row-rail">
                                <button
                                    type="button"
                                    className="row-nav row-nav-left"
                                    onClick={() => scrollRail("left")}
                                    aria-label="Scroll Recommendations left"
                                >
                                    <ChevronLeft size={16} />
                                </button>

                                <div
                                    className="row-scroller"
                                    ref={scrollerRef}
                                >
                                    {recommendations.map((item) => (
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
                                    onClick={() => scrollRail("right")}
                                    aria-label="Scroll Recommendations right"
                                >
                                    <ChevronRight size={16} />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </section>
    );
}

