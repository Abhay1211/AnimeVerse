import Link from "next/link";
import Image from "next/image";
import type { AnimeRelatedMedia } from "../../data/anime";
import { seedAnimePreview } from "./AnimeArchiveLoader";

const RELATION_LABELS: Record<string, string> = {
    ADAPTATION: "Adaptation",
    PREQUEL: "Prequel",
    SEQUEL: "Sequel",
    PARENT: "Parent",
    SIDE_STORY: "Side Story",
    CHARACTER: "Character",
    SUMMARY: "Summary",
    ALTERNATIVE: "Alternative",
    SPIN_OFF: "Spin Off",
    SOURCE: "Source",
    COMPILATION: "Compilation",
    CONTAINS: "Contains",
    OTHER: "Other",
};

/** AniList SCREAMING_SNAKE enum value -> "Screaming Snake". */
function formatEnumLabel(value: string): string {
    return value
        .toLowerCase()
        .split("_")
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
}

function formatRelationType(relationType: string) {
    return RELATION_LABELS[relationType] ?? formatEnumLabel(relationType);
}

export type AnimeDetailRelatedMediaProps = {
    relatedMedia: AnimeRelatedMedia[];
};

export default function AnimeDetailRelatedMedia({
    relatedMedia,
}: AnimeDetailRelatedMediaProps) {
    if (!relatedMedia || relatedMedia.length === 0) {
        return null;
    }

    return (
        <div className="anime-detail-related-media">
            <div className="anime-detail-section-heading">
                <span>RELATIONS</span>
                <h3>Related Media</h3>
            </div>

            <div className="anime-related-media-grid">
                {relatedMedia.slice(0, 6).map((item) => {
                    const isUnsupportedFormat =
                        item.type === "MANGA" || item.type === "NOVEL";

                    const cardBody = (
                        <>
                            <Image
                                src={item.poster}
                                alt={item.title}
                                width={96}
                                height={128}
                                className="object-cover"
                                loading="lazy"
                            />

                            <div className="anime-related-media-info">
                                <span className="anime-related-media-relation">
                                    {formatRelationType(item.relationType)}
                                </span>

                                <strong>{item.title}</strong>

                                <div className="anime-related-media-meta">
                                    <span>{item.type}</span>

                                    {item.episodes && (
                                        <span>EP {item.episodes}</span>
                                    )}

                                    {item.duration && (
                                        <span>{item.duration}</span>
                                    )}
                                </div>
                            </div>
                        </>
                    );

                    // Manga/Novel entries have no reader implemented yet —
                    // keep the card visible (same markup/data) but not a
                    // link, so it can't navigate anywhere. Every other
                    // related-media format keeps its existing click-through
                    // behavior.
                    if (isUnsupportedFormat) {
                        return (
                            <div
                                key={`${item.id}-${item.relationType}`}
                                className="anime-related-media-card is-disabled"
                                aria-disabled="true"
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
                            onClick={() => {
                                if (item.id) {
                                    seedAnimePreview({
                                        id: item.id,
                                        title: item.title,
                                        poster: item.poster,
                                    });
                                }
                            }}
                        >
                            {cardBody}
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
