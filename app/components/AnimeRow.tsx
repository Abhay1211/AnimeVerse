"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import type { Anime } from "../data/anime";
import { useCarouselScroll } from "../hooks/useCarouselScroll";
import AnimeCard from "./AnimeCard";
import CarouselNavButton from "./ui/CarouselNavButton";

type AnimeRowProps = {
    title: string;
    label?: string;
    anime: Anime[];
    /**
     * Destination for the compact "SHOW ALL" header action — an existing
     * route (typically a pre-filtered `/browse` link) representing the full
     * version of this category. Omitted entirely when not supplied, so this
     * stays opt-in per row.
     */
    showAllHref?: string;
};

export default function AnimeRow({
    title,
    label,
    anime,
    showAllHref,
}: AnimeRowProps) {
    const scrollerRef = useRef<HTMLDivElement>(null);
    const { canScrollLeft, canScrollRight, scroll } = useCarouselScroll(
        scrollerRef,
        { deps: [anime.length] }
    );

    return (
        <section
            className="catalog-row"
            id={
                title === "Trending Now"
                    ? "trending"
                    : title === "Top Rated"
                        ? "top-rated"
                        : undefined
            }
        >
            <div className="row-heading">
                <h2 className="row-title">
                    {label ? <span>{label}</span> : null}
                    {title}
                </h2>

                {showAllHref && (
                    <Link
                        href={showAllHref}
                        className="row-show-all"
                        aria-label={`Show all ${title.toLowerCase()}`}
                    >
                        SHOW ALL
                        <ChevronRight size={12} aria-hidden="true" />
                    </Link>
                )}
            </div>

            <div className="row-rail">
                <CarouselNavButton
                    direction="left"
                    size="md"
                    disabled={!canScrollLeft}
                    onClick={() => scroll("left")}
                    label={`Scroll ${title} left`}
                />

                <div className="row-scroller" ref={scrollerRef}>
                    {anime.slice(0, 20).map((item) => (
                        <AnimeCard
                            key={`${title}-${item.id}`}
                            id={item.id}
                            title={item.title}
                            nativeTitle={item.nativeTitle}
                            image={item.poster}
                            banner={item.banner}
                            score={item.score ?? undefined}
                            episodes={item.episodes ?? undefined}
                            format={item.type}
                            year={item.year}
                            status={item.status}
                            studios={item.studios}
                            genres={item.genres}
                            description={item.description}
                            trailerId={item.trailerId}
                            idMal={item.idMal}
                        />
                    ))}
                </div>

                <CarouselNavButton
                    direction="right"
                    size="md"
                    disabled={!canScrollRight}
                    onClick={() => scroll("right")}
                    label={`Scroll ${title} right`}
                />
            </div>
        </section>
    );
}
