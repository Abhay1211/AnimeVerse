"use client";

import type { AnimeCollection } from "../../data/collections";

type BrowseMastheadProps = {
    isAdult: boolean;
    activeCollection: AnimeCollection | null;
    resultLabel: string;
    pageLabel: string;
};

export default function BrowseMasthead({
    isAdult,
    activeCollection,
    resultLabel,
    pageLabel,
}: BrowseMastheadProps) {
    const eyebrow = isAdult
        ? "ARCHIVE // RESTRICTED 18+"
        : "ARCHIVE // DISCOVERY";
    const heading = isAdult ? "18+ Archive" : "Discover Anime";
    const description = isAdult
        ? "Explicit adult-rated anime entries filtered separately from the primary catalog index."
        : activeCollection
          ? `Exploring the ${activeCollection.label} index with composable genre, format, season, and sort controls.`
          : "Navigate curated editorial collections or narrow the archive by format, genre, release window, and score.";

    return (
        <header className="anime-browse-header browse-discovery-header">
            <div className="browse-masthead-main">
                <span className="anime-browse-label browse-masthead-eyebrow">
                    <span className="browse-masthead-dot" aria-hidden="true" />
                    <span>{eyebrow}</span>
                </span>
                <h1>{heading}</h1>
                <p className="browse-masthead-desc">{description}</p>
            </div>

            <div className="browse-masthead-index" aria-label="Archive index status">
                <span className="browse-masthead-index-label">
                    {activeCollection
                        ? activeCollection.label.toUpperCase()
                        : isAdult
                          ? "ADULT GATE"
                          : "FULL CATALOG"}
                </span>
                <span className="browse-masthead-index-value">
                    {resultLabel}
                    <span aria-hidden="true"> · </span>
                    {pageLabel}
                </span>
            </div>
        </header>
    );
}
