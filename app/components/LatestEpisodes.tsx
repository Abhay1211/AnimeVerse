"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { useRef, useState } from "react";
import { useCarouselScroll } from "../hooks/useCarouselScroll";
import AnimeCard from "./AnimeCard";
import CarouselNavButton from "./ui/CarouselNavButton";
import LatestEpisodeCard from "./LatestEpisodeCard";
import type { LatestEpisode } from "./useHomeAnime";

type LatestEpisodesProps = {
    episodes: LatestEpisode[];
    /**
     * Card style: "poster" renders the standard vertical <AnimeCard> (same
     * as the other home-page rows); "banner" renders the wide 16:9 episode
     * still with episode number overlay. Defaults to "banner".
     */
    cardStyle?: "banner" | "poster";
    /**
     * Whether to show the "VIEW MORE (N)" toggle that expands the row into a
     * multi-column grid. Set to false to render as a fixed scroller only.
     * Defaults to true.
     */
    expandable?: boolean;
};

export default function LatestEpisodes({
    episodes,
    cardStyle = "banner",
    expandable = true,
}: LatestEpisodesProps) {
    const [expanded, setExpanded] = useState(false);
    const scrollerRef = useRef<HTMLDivElement>(null);

    const { canScrollLeft, canScrollRight, scroll } = useCarouselScroll(
        scrollerRef,
        { deps: [episodes.length, cardStyle, expanded] }
    );

    if (episodes.length === 0) return null;

    const showExpanded = expandable && expanded;

    const renderCard = (episode: LatestEpisode) => {
        const key = `${episode.id}-${episode.latestEpisode}`;

        if (cardStyle === "poster") {
            return (
                <AnimeCard
                    key={key}
                    id={episode.id}
                    title={episode.title}
                    nativeTitle={episode.nativeTitle}
                    image={episode.poster}
                    banner={episode.banner}
                    score={episode.score ?? undefined}
                    episodes={episode.episodes ?? undefined}
                    format={episode.type}
                    year={episode.year}
                    status={episode.status}
                    studios={episode.studios}
                    genres={episode.genres}
                    description={episode.description}
                    trailerId={episode.trailerId}
                    idMal={episode.idMal}
                />
            );
        }

        return (
            <LatestEpisodeCard
                key={key}
                episode={episode}
            />
        );
    };

    return (
        <section
            className={`catalog-row latest-episodes ${
                showExpanded ? "is-expanded" : ""
            }`}
            id="latest-episodes"
        >
            <div className="row-heading">
                <h2 className="row-title">
                    <span>{"///"}</span>
                    LATEST RELEASES
                </h2>
            </div>

            {showExpanded ? (
                <>
                    <div className="latest-episodes-grid">
                        {episodes.map(renderCard)}
                    </div>

                    <div className="latest-episodes-more">
                        <button
                            type="button"
                            className="latest-episodes-toggle"
                            onClick={() => setExpanded(false)}
                        >
                            <ChevronUp size={13} aria-hidden="true" />
                            CLOSE
                        </button>
                    </div>
                </>
            ) : (
                <>
                    <div className="row-rail">
                        <CarouselNavButton
                            direction="left"
                            size="md"
                            disabled={!canScrollLeft}
                            onClick={() => scroll("left")}
                            label="Scroll latest episodes left"
                        />

                        <div
                            className="row-scroller latest-episodes-scroller"
                            ref={scrollerRef}
                        >
                            {episodes.map(renderCard)}
                        </div>

                        <CarouselNavButton
                            direction="right"
                            size="md"
                            disabled={!canScrollRight}
                            onClick={() => scroll("right")}
                            label="Scroll latest episodes right"
                        />
                    </div>

                    {expandable && (
                        <div className="latest-episodes-more">
                            <button
                                type="button"
                                className="latest-episodes-toggle"
                                onClick={() => setExpanded(true)}
                            >
                                <ChevronDown
                                    size={13}
                                    aria-hidden="true"
                                />
                                VIEW MORE
                                <span className="latest-episodes-count">
                                    ({episodes.length})
                                </span>
                            </button>
                        </div>
                    )}
                </>
            )}
        </section>
    );
}
