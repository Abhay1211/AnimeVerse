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

    return `${days}d ${hours}h ${minutes}m ${remainingSeconds}s`;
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
    return (
        <div className="anime-detail-stats-section">
            <div className="anime-detail-stats">
                <div>
                    <span>Format</span>
                    <strong>{anime.type}</strong>
                </div>

                <div>
                    <span>Episodes</span>
                    <strong>
                        {anime.type?.toUpperCase() === "MOVIE"
                            ? "—"
                            : anime.episodes ?? "Unknown"}
                    </strong>
                </div>

                <div>
                    <span>Seasons</span>
                    <strong>
                        {anime.type?.toUpperCase() === "MOVIE"
                            ? "—"
                            : totalSeasons ?? "Unknown"}
                    </strong>
                </div>

                <div>
                    <span>Duration</span>
                    <strong>
                        {anime.duration ? `${anime.duration} min` : "Unknown"}
                    </strong>
                </div>

                <div>
                    <span>Score</span>
                    <strong>{formatScore(anime.score) ?? "N/A"}</strong>
                </div>

                <div>
                    <span>Status</span>
                    <strong>{anime.status || "Unknown"}</strong>
                </div>

                <div>
                    <span>Studio</span>
                    <strong>
                        {displayStudios.length
                            ? displayStudios.join(", ")
                            : "Unknown"}
                    </strong>
                </div>

                <div>
                    <span>Season</span>
                    <strong>
                        {anime.season && anime.seasonYear
                            ? `${anime.season} ${anime.seasonYear}`
                            : "Unknown"}
                    </strong>
                </div>

                <div>
                    <span>Popularity</span>
                    <strong>
                        {anime.popularity
                            ? anime.popularity.toLocaleString()
                            : "Unknown"}
                    </strong>
                </div>

                <div>
                    <span>MAL ID</span>
                    <strong>{anime.idMal ?? "Unknown"}</strong>
                </div>

                <div>
                    <span>Aired</span>
                    <strong>
                        {anime.startDate?.year
                            ? `${anime.startDate.year}-${String(
                                  anime.startDate.month ?? 1
                              ).padStart(2, "0")}-${String(
                                  anime.startDate.day ?? 1
                              ).padStart(2, "0")}${
                                  anime.endDate?.year
                                      ? ` → ${anime.endDate.year}-${String(
                                            anime.endDate.month ?? 1
                                        ).padStart(2, "0")}-${String(
                                            anime.endDate.day ?? 1
                                        ).padStart(2, "0")}`
                                      : " → Present"
                              }`
                            : "Unknown"}
                    </strong>
                </div>

                <div>
                    <span>Next Episode</span>

                    {anime.nextAiringEpisode ? (
                        <>
                            <strong>
                                Episode {anime.nextAiringEpisode.episode}
                            </strong>

                            <small>
                                {timeLeft !== null
                                    ? formatTimeLeft(timeLeft)
                                    : "Calculating..."}
                            </small>
                        </>
                    ) : (
                        <strong>N/A</strong>
                    )}
                </div>

                {/* New AniList-sourced fields below only ever
                    render when AniList actually returned a
                    value — no "Unknown"/"N/A" placeholders,
                    unlike the pre-existing rows above. */}

                {anime.producers.length > 0 && (
                    <div>
                        <span>Producers</span>
                        <strong>
                            {anime.producers.slice(0, 4).join(", ")}
                        </strong>
                    </div>
                )}

                {anime.source && (
                    <div>
                        <span>Source</span>
                        <strong>{formatEnumLabel(anime.source)}</strong>
                    </div>
                )}

                {anime.countryOfOrigin && (
                    <div>
                        <span>Origin</span>
                        <strong>
                            {COUNTRY_NAMES[anime.countryOfOrigin] ??
                                anime.countryOfOrigin}
                        </strong>
                    </div>
                )}

                {anime.isAdult && (
                    <div>
                        <span>Content Rating</span>
                        <strong>Mature (18+)</strong>
                    </div>
                )}

                {anime.synonyms.length > 0 && (
                    <div>
                        <span>Also Known As</span>
                        <strong>
                            {anime.synonyms.slice(0, 3).join(", ")}
                        </strong>
                    </div>
                )}
            </div>
        </div>
    );
}
