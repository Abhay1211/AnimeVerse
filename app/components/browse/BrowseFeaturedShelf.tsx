"use client";

import { createScope, createTimeline, stagger, utils } from "animejs";
import { ArrowUpRight, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { formatScore, type Anime } from "../../data/anime";
import type { AnimeCollection } from "../../data/collections";
import { seedAnimePreview } from "../anime-detail/AnimeArchiveLoader";

type BrowseFeaturedShelfProps = {
    anime: Anime[];
    activeCollection: AnimeCollection | null;
};

function cleanSynopsis(raw: string | null | undefined): string {
    if (!raw) return "";
    return raw
        .replace(/<br\s*\/?>/gi, " ")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
}

export default function BrowseFeaturedShelf({
    anime,
    activeCollection,
}: BrowseFeaturedShelfProps) {
    const shelfRef = useRef<HTMLElement>(null);
    const hasAnimatedRef = useRef(false);

    const spotlight = anime[0];
    const supporting = useMemo(() => anime.slice(1, 5), [anime]);

    const clearInlineStyles = useCallback(() => {
        const root = shelfRef.current;
        if (!root) return;
        root.querySelectorAll<HTMLElement>(
            ".browse-spotlight-card, .browse-shelf-pick"
        ).forEach((el) => {
            el.style.opacity = "";
            el.style.transform = "";
        });
    }, []);

    // Run one restrained initial entrance per mount of the featured shelf,
    // never re-running on pagination or unrelated updates.
    useEffect(() => {
        const root = shelfRef.current;
        if (!root || !spotlight || hasAnimatedRef.current) return;
        hasAnimatedRef.current = true;

        const scope = createScope({
            root: shelfRef,
            mediaQueries: {
                reduceMotion: "(prefers-reduced-motion: reduce)",
            },
        }).add((self) => {
            if (self?.matches.reduceMotion) {
                clearInlineStyles();
                return;
            }

            utils.set(".browse-spotlight-card", { opacity: 0, y: 10 });
            utils.set(".browse-shelf-pick", { opacity: 0, y: 8 });

            createTimeline({
                defaults: { ease: "out(3)" },
                onComplete: clearInlineStyles,
            })
                .add(
                    ".browse-spotlight-card",
                    {
                        opacity: [0, 1],
                        y: [10, 0],
                        duration: 380,
                    },
                    0
                )
                .add(
                    ".browse-shelf-pick",
                    {
                        opacity: [0, 1],
                        y: [8, 0],
                        duration: 320,
                        delay: stagger(45),
                    },
                    90
                );
        });

        return () => {
            scope.revert();
            clearInlineStyles();
        };
    }, [spotlight, clearInlineStyles]);

    if (!spotlight || supporting.length === 0) return null;

    const spotlightScore = formatScore(spotlight.score);
    const spotlightSynopsis = cleanSynopsis(spotlight.description);
    const spotlightSpecs: string[] = [];
    if (spotlight.type) spotlightSpecs.push(spotlight.type);
    if (spotlight.year) spotlightSpecs.push(String(spotlight.year));
    if (
        spotlight.type?.toUpperCase() !== "MOVIE" &&
        typeof spotlight.episodes === "number" &&
        spotlight.episodes > 0
    ) {
        spotlightSpecs.push(`${spotlight.episodes} EP`);
    }

    const handleSeed = (item: Anime) => {
        seedAnimePreview({
            id: item.id,
            title: item.title,
            image: item.poster,
            banner: item.banner,
        });
    };

    const shelfHeading = activeCollection
        ? `${activeCollection.label} Spotlight`
        : "Curated Spotlight";

    return (
        <section
            ref={shelfRef}
            className="browse-featured-shelf"
            aria-label={shelfHeading}
        >
            <div className="browse-section-head">
                <div className="browse-section-titles">
                    <span className="browse-section-eyebrow">
                        {activeCollection
                            ? `COLLECTION // ${activeCollection.label.toUpperCase()}`
                            : "ARCHIVE HIGHLIGHTS"}
                    </span>
                    <h2>{shelfHeading}</h2>
                </div>
                <span className="browse-section-note">
                    {supporting.length + 1} FEATURED ENTRIES
                </span>
            </div>

            <div className="browse-featured-grid">
                {/* PRIMARY EDITORIAL SPOTLIGHT */}
                <Link
                    href={`/anime/${spotlight.id}`}
                    className="browse-spotlight-card"
                    onClick={() => handleSeed(spotlight)}
                >
                    <div
                        className="browse-spotlight-backdrop"
                        aria-hidden="true"
                    >
                        <Image
                            src={spotlight.banner || spotlight.poster}
                            alt=""
                            fill
                            priority
                            sizes="(max-width: 1024px) 100vw, 60vw"
                            className={`browse-spotlight-bg-img${
                                spotlight.banner ? "" : " is-poster-veil"
                            }`}
                        />
                        <div className="browse-spotlight-scrim" />
                    </div>

                    <div className="browse-spotlight-inner">
                        <div className="browse-spotlight-poster">
                            <Image
                                src={spotlight.poster}
                                alt={spotlight.title}
                                fill
                                priority
                                sizes="(max-width: 768px) 96px, 128px"
                                className="object-cover"
                            />
                        </div>

                        <div className="browse-spotlight-body">
                            <div className="browse-spotlight-top">
                                <span className="browse-spotlight-badge">
                                    SPOTLIGHT // #01
                                </span>
                                {spotlightScore && (
                                    <span className="browse-spotlight-score">
                                        <Star
                                            size={12}
                                            fill="#c29b68"
                                            color="#c29b68"
                                            aria-hidden="true"
                                        />
                                        <span>{spotlightScore}</span>
                                    </span>
                                )}
                                {spotlightSpecs.length > 0 && (
                                    <span className="browse-spotlight-specs">
                                        {spotlightSpecs.join(" · ")}
                                    </span>
                                )}
                            </div>

                            <h3 className="browse-spotlight-title">
                                {spotlight.title}
                            </h3>

                            {spotlight.nativeTitle &&
                                spotlight.nativeTitle !== spotlight.title && (
                                    <p className="browse-spotlight-native">
                                        {spotlight.nativeTitle}
                                    </p>
                                )}

                            {spotlightSynopsis && (
                                <p className="browse-spotlight-synopsis">
                                    {spotlightSynopsis}
                                </p>
                            )}

                            <div className="browse-spotlight-footer">
                                {spotlight.genres.length > 0 && (
                                    <div className="browse-spotlight-genres">
                                        {spotlight.genres
                                            .slice(0, 3)
                                            .map((genre) => (
                                                <span key={genre}>{genre}</span>
                                            ))}
                                    </div>
                                )}

                                <span className="browse-spotlight-cta">
                                    <span>Open Dossier</span>
                                    <ArrowUpRight size={14} aria-hidden="true" />
                                </span>
                            </div>
                        </div>
                    </div>
                </Link>

                {/* SUPPORTING ARCHIVE PICKS (02..05) */}
                <div className="browse-shelf-picks">
                    {supporting.map((item, idx) => {
                        const score = formatScore(item.score);
                        const metaParts = [
                            item.type || null,
                            item.year ? String(item.year) : null,
                            item.type?.toUpperCase() !== "MOVIE" &&
                            item.episodes
                                ? `${item.episodes} EP`
                                : null,
                        ].filter(Boolean);

                        return (
                            <Link
                                key={item.id}
                                href={`/anime/${item.id}`}
                                className="browse-shelf-pick"
                                onClick={() => handleSeed(item)}
                            >
                                <span
                                    className="browse-shelf-pick-num"
                                    aria-hidden="true"
                                >
                                    {String(idx + 2).padStart(2, "0")}
                                </span>

                                <div className="browse-shelf-pick-poster">
                                    <Image
                                        src={item.poster}
                                        alt={item.title}
                                        fill
                                        sizes="56px"
                                        className="object-cover"
                                    />
                                </div>

                                <div className="browse-shelf-pick-info">
                                    <h3
                                        className="browse-shelf-pick-title"
                                        title={item.title}
                                    >
                                        {item.title}
                                    </h3>
                                    {metaParts.length > 0 && (
                                        <p className="browse-shelf-pick-meta">
                                            {metaParts.join(" · ")}
                                        </p>
                                    )}
                                    {item.genres.length > 0 && (
                                        <p className="browse-shelf-pick-genres">
                                            {item.genres.slice(0, 2).join(" / ")}
                                        </p>
                                    )}
                                </div>

                                {score && (
                                    <span className="browse-shelf-pick-score">
                                        <Star
                                            size={11}
                                            fill="#c29b68"
                                            color="#c29b68"
                                            aria-hidden="true"
                                        />
                                        <span>{score}</span>
                                    </span>
                                )}
                            </Link>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
