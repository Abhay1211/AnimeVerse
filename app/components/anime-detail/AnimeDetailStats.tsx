import {
    Activity,
    Clock,
    ExternalLink,
    Film,
    Layers,
    Radio,
    Sparkles,
    Star,
    Tv,
} from "lucide-react";
import { formatScore, type Anime } from "../../data/anime";

/** AniList `countryOfOrigin` (ISO 3166-1 alpha-2) for the handful of
 *  countries anime/manga adaptations actually originate from — anything
 *  else just falls back to showing the raw code. */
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
    totalSeasons,
    displayStudios,
    timeLeft,
}: AnimeDetailStatsProps) {
    const scoreVal = formatScore(anime.score);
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
                            <span>NEXT AIRING</span>
                        </div>
                        <span className="anime-detail-airing-ep">
                            Episode {anime.nextAiringEpisode.episode}
                        </span>
                    </div>

                    <div className="anime-detail-airing-countdown">
                        <Clock size={16} aria-hidden="true" />
                        <strong>
                            {timeLeft !== null
                                ? formatTimeLeft(timeLeft)
                                : "Calculating..."}
                        </strong>
                    </div>
                </div>
            )}

            {/* KEY FACTS GRID */}
            <div className="anime-detail-facts-section">
                <div className="anime-detail-facts-heading">
                    <span>OVERVIEW</span>
                    <h4>Key Facts</h4>
                </div>

                <div className="anime-detail-facts-grid">
                    {/* Score */}
                    <div className="anime-detail-fact-card">
                        <div className="anime-detail-fact-icon score-icon">
                            <Star size={15} />
                        </div>
                        <div className="anime-detail-fact-content">
                            <span className="anime-detail-fact-label">Score</span>
                            <strong className="anime-detail-fact-value score-value">
                                {scoreVal ? `${scoreVal} / 10` : "N/A"}
                            </strong>
                        </div>
                    </div>

                    {/* Format */}
                    <div className="anime-detail-fact-card">
                        <div className="anime-detail-fact-icon">
                            {isMovie ? <Film size={15} /> : <Tv size={15} />}
                        </div>
                        <div className="anime-detail-fact-content">
                            <span className="anime-detail-fact-label">Format</span>
                            <strong className="anime-detail-fact-value">
                                {anime.type ?? "Unknown"}
                            </strong>
                        </div>
                    </div>

                    {/* Episodes */}
                    <div className="anime-detail-fact-card">
                        <div className="anime-detail-fact-icon">
                            <Layers size={15} />
                        </div>
                        <div className="anime-detail-fact-content">
                            <span className="anime-detail-fact-label">Episodes</span>
                            <strong className="anime-detail-fact-value">
                                {isMovie
                                    ? "1 Movie"
                                    : anime.episodes
                                      ? `${anime.episodes} Eps`
                                      : "Unknown"}
                            </strong>
                        </div>
                    </div>

                    {/* Seasons */}
                    <div className="anime-detail-fact-card">
                        <div className="anime-detail-fact-icon">
                            <Sparkles size={15} />
                        </div>
                        <div className="anime-detail-fact-content">
                            <span className="anime-detail-fact-label">Seasons</span>
                            <strong className="anime-detail-fact-value">
                                {isMovie
                                    ? "—"
                                    : totalSeasons
                                      ? `${totalSeasons} ${totalSeasons === 1 ? "Season" : "Seasons"}`
                                      : "—"}
                            </strong>
                        </div>
                    </div>

                    {/* Status */}
                    <div className="anime-detail-fact-card">
                        <div className="anime-detail-fact-icon">
                            <Activity size={15} />
                        </div>
                        <div className="anime-detail-fact-content">
                            <span className="anime-detail-fact-label">Status</span>
                            <strong className="anime-detail-fact-value">
                                {anime.status || "Unknown"}
                            </strong>
                        </div>
                    </div>

                    {/* Duration */}
                    <div className="anime-detail-fact-card">
                        <div className="anime-detail-fact-icon">
                            <Clock size={15} />
                        </div>
                        <div className="anime-detail-fact-content">
                            <span className="anime-detail-fact-label">Duration</span>
                            <strong className="anime-detail-fact-value">
                                {anime.duration ? `${anime.duration} min` : "Unknown"}
                            </strong>
                        </div>
                    </div>
                </div>
            </div>

            {/* DETAILED SPECIFICATIONS LIST */}
            <div className="anime-detail-specs-section">
                <div className="anime-detail-facts-heading">
                    <span>SPECIFICATIONS</span>
                    <h4>Information</h4>
                </div>

                <div className="anime-detail-specs-list">
                    {/* Studio */}
                    <div className="anime-detail-spec-row">
                        <span className="anime-detail-spec-label">Studio</span>
                        <span className="anime-detail-spec-val highlight">
                            {displayStudios.length
                                ? displayStudios.join(", ")
                                : "Unknown"}
                        </span>
                    </div>

                    {/* Season / Year */}
                    <div className="anime-detail-spec-row">
                        <span className="anime-detail-spec-label">Season</span>
                        <span className="anime-detail-spec-val">
                            {anime.season && anime.seasonYear
                                ? `${anime.season} ${anime.seasonYear}`
                                : anime.year
                                  ? String(anime.year)
                                  : "Unknown"}
                        </span>
                    </div>

                    {/* Source */}
                    {anime.source && (
                        <div className="anime-detail-spec-row">
                            <span className="anime-detail-spec-label">Source</span>
                            <span className="anime-detail-spec-val">
                                {formatEnumLabel(anime.source)}
                            </span>
                        </div>
                    )}

                    {/* Country of Origin */}
                    {anime.countryOfOrigin && (
                        <div className="anime-detail-spec-row">
                            <span className="anime-detail-spec-label">Origin</span>
                            <span className="anime-detail-spec-val">
                                {COUNTRY_NAMES[anime.countryOfOrigin] ??
                                    anime.countryOfOrigin}
                            </span>
                        </div>
                    )}

                    {/* Aired Date */}
                    <div className="anime-detail-spec-row">
                        <span className="anime-detail-spec-label">Aired</span>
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
                            <span className="anime-detail-spec-label">Popularity</span>
                            <span className="anime-detail-spec-val">
                                #{anime.popularity.toLocaleString()}
                            </span>
                        </div>
                    ) : null}

                    {/* Content Rating */}
                    {anime.isAdult && (
                        <div className="anime-detail-spec-row">
                            <span className="anime-detail-spec-label">Rating</span>
                            <span className="anime-detail-spec-val mature">
                                Mature (18+)
                            </span>
                        </div>
                    )}

                    {/* MAL ID */}
                    {anime.idMal && (
                        <div className="anime-detail-spec-row">
                            <span className="anime-detail-spec-label">MyAnimeList</span>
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
                            <span className="anime-detail-spec-label">Also Known As</span>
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

