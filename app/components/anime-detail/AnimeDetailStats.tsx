import {
    Clock,
    ExternalLink,
    Radio,
    ShieldAlert,
} from "lucide-react";
import { type Anime } from "../../data/anime";

/** AniList `countryOfOrigin` (ISO 3166-1 alpha-2) */
const COUNTRY_NAMES: Record<string, string> = {
    JP: "Japan",
    KR: "South Korea",
    CN: "China",
    TW: "Taiwan",
};

function formatTimeLeft(seconds: number) {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    if (days > 0) {
        return `${days}d ${hours}h ${minutes}m`;
    }
    return `${hours}h ${minutes}m ${remainingSeconds}s`;
}

/** AniList SCREAMING_SNAKE enum value -> "Screaming Snake". */
function formatEnumLabel(value: string): string {
    return value
        .toLowerCase()
        .split("_")
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
}

export type AnimeDetailStatsProps = {
    anime: Anime;
    totalSeasons: number | null;
    displayStudios: string[];
    timeLeft: number | null;
};

export default function AnimeDetailStats({
    anime,
    displayStudios,
    timeLeft,
}: AnimeDetailStatsProps) {
    const isMovie = anime.type?.toUpperCase() === "MOVIE";

    return (
        <div className="anime-detail-info-panel">
            {/* NEXT AIRING EPISODE COUNTDOWN (IF AIRING) */}
            {anime.nextAiringEpisode && (
                <div className="anime-detail-airing-card">
                    <div className="anime-detail-airing-header">
                        <div className="anime-detail-airing-badge">
                            <span className="anime-detail-pulse-dot" />
                            <Radio size={13} aria-hidden="true" />
                            <span>NEXT BROADCAST</span>
                        </div>
                        <span className="anime-detail-airing-ep">
                            Episode {anime.nextAiringEpisode.episode}
                        </span>
                    </div>

                    <div className="anime-detail-airing-countdown">
                        <Clock size={15} aria-hidden="true" />
                        <strong>
                            {timeLeft !== null
                                ? formatTimeLeft(timeLeft)
                                : "Calculating…"}
                        </strong>
                    </div>
                </div>
            )}

            {/* CURATOR'S ARCHIVE DOSSIER (Unified editorial specifications) */}
            <div className="anime-detail-specs-section">
                <div className="anime-detail-facts-heading">
                    <span>ARCHIVE INDEX</span>
                    <h2>Production Dossier</h2>
                </div>

                <div className="anime-detail-specs-list">
                    {/* Studio */}
                    <div className="anime-detail-spec-row">
                        <span className="anime-detail-spec-label">Animation Studio</span>
                        <span className="anime-detail-spec-val highlight">
                            {displayStudios.length
                                ? displayStudios.join(", ")
                                : "Unknown Studio"}
                        </span>
                    </div>

                    {/* Season / Year */}
                    <div className="anime-detail-spec-row">
                        <span className="anime-detail-spec-label">Release Window</span>
                        <span className="anime-detail-spec-val">
                            {anime.season && anime.seasonYear
                                ? `${anime.season} ${anime.seasonYear}`
                                : anime.year
                                  ? String(anime.year)
                                  : "Unknown"}
                        </span>
                    </div>

                    {/* Runtime / Duration */}
                    {anime.duration ? (
                        <div className="anime-detail-spec-row">
                            <span className="anime-detail-spec-label">
                                {isMovie ? "Feature Length" : "Episode Length"}
                            </span>
                            <span className="anime-detail-spec-val">
                                {anime.duration} min
                            </span>
                        </div>
                    ) : null}

                    {/* Source */}
                    {anime.source && (
                        <div className="anime-detail-spec-row">
                            <span className="anime-detail-spec-label">Source Origin</span>
                            <span className="anime-detail-spec-val">
                                {formatEnumLabel(anime.source)}
                            </span>
                        </div>
                    )}

                    {/* Country of Origin */}
                    {anime.countryOfOrigin && (
                        <div className="anime-detail-spec-row">
                            <span className="anime-detail-spec-label">Country</span>
                            <span className="anime-detail-spec-val">
                                {COUNTRY_NAMES[anime.countryOfOrigin] ??
                                    anime.countryOfOrigin}
                            </span>
                        </div>
                    )}

                    {/* Aired Date */}
                    <div className="anime-detail-spec-row">
                        <span className="anime-detail-spec-label">Broadcast Run</span>
                        <span className="anime-detail-spec-val">
                            {anime.startDate?.year
                                ? `${anime.startDate.year}-${String(
                                      anime.startDate.month ?? 1
                                  ).padStart(2, "0")}-${String(
                                      anime.startDate.day ?? 1
                                  ).padStart(2, "0")}${
                                      anime.endDate?.year
                                          ? ` to ${anime.endDate.year}-${String(
                                                anime.endDate.month ?? 1
                                            ).padStart(2, "0")}-${String(
                                                anime.endDate.day ?? 1
                                            ).padStart(2, "0")}`
                                          : " to Present"
                                  }`
                                : "Unknown"}
                        </span>
                    </div>

                    {/* Producers */}
                    {anime.producers.length > 0 && (
                        <div className="anime-detail-spec-row">
                            <span className="anime-detail-spec-label">Producers</span>
                            <span className="anime-detail-spec-val">
                                {anime.producers.slice(0, 3).join(", ")}
                            </span>
                        </div>
                    )}

                    {/* Popularity */}
                    {anime.popularity ? (
                        <div className="anime-detail-spec-row">
                            <span className="anime-detail-spec-label">Archive Rank</span>
                            <span className="anime-detail-spec-val">
                                #{anime.popularity.toLocaleString()}
                            </span>
                        </div>
                    ) : null}

                    {/* Content Rating */}
                    {anime.isAdult && (
                        <div className="anime-detail-spec-row">
                            <span className="anime-detail-spec-label">Content Advisory</span>
                            <span className="anime-detail-spec-val mature flex items-center gap-1 justify-end">
                                <ShieldAlert size={12} />
                                Mature (18+)
                            </span>
                        </div>
                    )}

                    {/* MAL ID Link */}
                    {anime.idMal && (
                        <div className="anime-detail-spec-row">
                            <span className="anime-detail-spec-label">MAL Registry</span>
                            <a
                                href={`https://myanimelist.net/anime/${anime.idMal}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="anime-detail-mal-link"
                            >
                                <span>#{anime.idMal}</span>
                                <ExternalLink size={11} aria-hidden="true" />
                            </a>
                        </div>
                    )}

                    {/* Also Known As (Synonyms) */}
                    {anime.synonyms.length > 0 && (
                        <div className="anime-detail-spec-row synonyms-row">
                            <span className="anime-detail-spec-label">Alternative Titles</span>
                            <span className="anime-detail-spec-val synonyms-val">
                                {anime.synonyms.slice(0, 3).join(" • ")}
                            </span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
