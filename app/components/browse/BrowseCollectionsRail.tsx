"use client";

import {
    BROWSE_COLLECTION_LIST,
    type AnimeCollectionSlug,
} from "../../data/collections";
import { useHorizontalRail } from "./useHorizontalRail";

type BrowseCollectionsRailProps = {
    activeSlug: AnimeCollectionSlug | "";
    onSelectCollection: (slug: AnimeCollectionSlug | "") => void;
};

export default function BrowseCollectionsRail({
    activeSlug,
    onSelectCollection,
}: BrowseCollectionsRailProps) {
    const { trackRef, canScrollLeft, canScrollRight, handleRailKeyDown } =
        useHorizontalRail(activeSlug);

    return (
        <nav
            className="browse-collections-rail"
            aria-label="Curated collections"
            data-fade-left={canScrollLeft ? "true" : "false"}
            data-fade-right={canScrollRight ? "true" : "false"}
        >
            <div
                ref={trackRef}
                className="browse-collections-track"
                onKeyDown={handleRailKeyDown}
            >
                <button
                    type="button"
                    className={`browse-collection-btn${
                        activeSlug === "" ? " is-active" : ""
                    }`}
                    aria-pressed={activeSlug === ""}
                    onClick={() => onSelectCollection("")}
                >
                    <span className="browse-collection-num" aria-hidden="true">
                        00
                    </span>
                    <span className="browse-collection-label">All Catalog</span>
                </button>

                {BROWSE_COLLECTION_LIST.map((col, idx) => {
                    const isActive = activeSlug === col.slug;
                    return (
                        <button
                            key={col.slug}
                            type="button"
                            className={`browse-collection-btn${
                                isActive ? " is-active" : ""
                            }`}
                            aria-pressed={isActive}
                            onClick={() => onSelectCollection(col.slug)}
                        >
                            <span
                                className="browse-collection-num"
                                aria-hidden="true"
                            >
                                {String(idx + 1).padStart(2, "0")}
                            </span>
                            <span className="browse-collection-label">
                                {col.label}
                            </span>
                        </button>
                    );
                })}
            </div>
        </nav>
    );
}
