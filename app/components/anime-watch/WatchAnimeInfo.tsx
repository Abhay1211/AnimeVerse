"use client";

import { useState } from "react";
import Link from "next/link";
import {
    AlertCircle,
    BookmarkCheck,
    Check,
    ChevronDown,
    ChevronUp,
    RefreshCw,
    Star,
} from "lucide-react";
import { formatScore, type Anime } from "../../data/anime";

/** Strip HTML AniList sometimes leaves in `description` (e.g. `<br>`, `<i>`). */
function plainDescription(description: string | undefined): string {
    if (!description) return "";
    return description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export type SyncNotice = {
    type: "success" | "info" | "error";
    text: string;
} | null;

export type WatchAnimeInfoProps = {
    anime: Anime;
    animeId: string;
    episode: number;
    isMovie: boolean;
    isAniListConnected: boolean;
    aniListProgress?: number | null;
    syncLoading: boolean;
    syncNotice: SyncNotice;
    onManualSync: () => void;
};

export default function WatchAnimeInfo({
    anime,
    animeId,
    episode,
    isMovie,
    isAniListConnected,
    aniListProgress,
    syncLoading,
    syncNotice,
    onManualSync,
}: WatchAnimeInfoProps) {
    const [synopsisExpanded, setSynopsisExpanded] = useState(false);

    const formattedScore = formatScore(anime.score);
    const cleanDesc = plainDescription(anime.description);
    const isSynopsisLong = cleanDesc.length > 240;

    const displayStudio = anime.mainStudios[0] ?? anime.studios[0];

    return (
        <section
            aria-label="Anime information and details"
            className="rounded-xl border border-[#2e2720] bg-[#171411] p-4 sm:p-5 transition"
        >
            {/* Header: Poster + Title + Genres */}
            <div className="flex gap-4">
                <Link
                    href={`/anime/${animeId}`}
                    className="group relative aspect-[2/3] w-20 sm:w-24 shrink-0 overflow-hidden rounded-lg border border-[#2e2720] bg-[#1e1a16] transition hover:border-[#c29b68]"
                >
                    {anime.poster && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                            src={anime.poster}
                            alt=""
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                    )}
                </Link>

                <div className="min-w-0 flex-1 flex flex-col justify-center">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        {formattedScore && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/30 bg-amber-950/30 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                                <Star
                                    size={11}
                                    fill="#fbbf24"
                                    aria-hidden="true"
                                />
                                {formattedScore}
                                <span className="text-[#6e665b] font-normal text-[11px]">/10</span>
                            </span>
                        )}

                        {anime.type && (
                            <span className="rounded-md border border-[#2e2720] bg-[#1e1a16] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#a89f91] uppercase">
                                {anime.type}
                            </span>
                        )}
                    </div>

                    <Link
                        href={`/anime/${animeId}`}
                        className="line-clamp-2 text-sm sm:text-base font-bold text-[#f5f0e8] transition hover:text-[#c29b68] leading-snug tracking-tight"
                        title={anime.title}
                    >
                        {anime.title}
                    </Link>

                    {anime.nativeTitle && (
                        <p className="mt-0.5 truncate text-xs text-[#6e665b]">
                            {anime.nativeTitle}
                        </p>
                    )}

                    {/* Genre chips */}
                    {anime.genres.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {anime.genres.slice(0, 5).map((genre) => (
                                <span
                                    key={genre}
                                    className="rounded-full border border-[#2e2720] bg-[#1e1a16] px-2.5 py-0.5 text-[11px] font-medium text-[#a89f91] transition hover:border-[#c29b68] hover:text-[#f5f0e8]"
                                >
                                    {genre}
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Synopsis with progressive disclosure */}
            {cleanDesc && (
                <div className="mt-4 pt-3.5 border-t border-[#2e2720]">
                    <p
                        className={`text-xs sm:text-sm leading-relaxed text-[#a89f91] ${
                            synopsisExpanded ? "" : "line-clamp-3"
                        }`}
                    >
                        {cleanDesc}
                    </p>

                    {isSynopsisLong && (
                        <button
                            type="button"
                            onClick={() => setSynopsisExpanded(!synopsisExpanded)}
                            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#c29b68] hover:text-[#d4a373] transition cursor-pointer"
                        >
                            <span>{synopsisExpanded ? "Show Less" : "Read Full Synopsis"}</span>
                            {synopsisExpanded ? (
                                <ChevronUp size={13} />
                            ) : (
                                <ChevronDown size={13} />
                            )}
                        </button>
                    )}
                </div>
            )}

            {/* Key Facts grid */}
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5 border-t border-[#2e2720] pt-3.5">
                <div className="rounded-lg border border-[#2e2720] bg-[#1e1a16] p-2.5">
                    <p className="text-xs font-medium text-[#6e665b]">
                        Format
                    </p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-[#f5f0e8]">
                        {anime.type || "TV"}
                    </p>
                </div>

                {anime.year && (
                    <div className="rounded-lg border border-[#2e2720] bg-[#1e1a16] p-2.5">
                        <p className="text-xs font-medium text-[#6e665b]">
                            Year
                        </p>
                        <p className="mt-0.5 font-mono text-xs font-semibold text-[#f5f0e8]">
                            {anime.year}
                        </p>
                    </div>
                )}

                {anime.episodes != null && (
                    <div className="rounded-lg border border-[#2e2720] bg-[#1e1a16] p-2.5">
                        <p className="text-xs font-medium text-[#6e665b]">
                            Episodes
                        </p>
                        <p className="mt-0.5 font-mono text-xs font-semibold text-[#f5f0e8]">
                            {anime.episodes} eps
                        </p>
                    </div>
                )}

                {displayStudio && (
                    <div className="rounded-lg border border-[#2e2720] bg-[#1e1a16] p-2.5">
                        <p className="text-xs font-medium text-[#6e665b]">
                            Studio
                        </p>
                        <p className="mt-0.5 truncate font-mono text-xs font-semibold text-[#f5f0e8]" title={displayStudio}>
                            {displayStudio}
                        </p>
                    </div>
                )}
            </div>

            {/* AniList sync action bar */}
            {isAniListConnected && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#2e2720] bg-[#1e1a16] p-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span
                            className="inline-flex h-2 w-2 rounded-full bg-[#c29b68]"
                            aria-hidden="true"
                        />
                        <div className="flex flex-col min-w-0">
                            <span className="text-xs font-semibold text-[#f5f0e8] truncate flex items-center gap-1.5">
                                <span>AniList Progress Sync</span>
                                {typeof aniListProgress === "number" && aniListProgress > 0 && (
                                    <span className="font-mono text-[10px] font-normal px-1.5 py-0.2 rounded bg-[#171411] text-[#c29b68] border border-[#2e2720]">
                                        List: Ep {aniListProgress}
                                    </span>
                                )}
                            </span>
                            <span className="text-[11px] text-[#6e665b] truncate">
                                Progress synchronizes automatically as you watch
                            </span>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onManualSync}
                        disabled={syncLoading}
                        title="Sync now manually if needed"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2e2720] bg-[#171411] text-[#c29b68] hover:border-[#c29b68] hover:bg-[#2e2720] transition font-mono text-xs font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                    >
                        {syncLoading ? (
                            <RefreshCw size={12} className="animate-spin" />
                        ) : (
                            <BookmarkCheck size={12} />
                        )}
                        <span>
                            {syncLoading
                                ? "Syncing…"
                                : isMovie
                                  ? "Sync Movie"
                                  : `Sync Ep ${episode}`}
                        </span>
                    </button>
                </div>
            )}

            {/* Sync feedback notification */}
            {syncNotice && (
                <div
                    className={`mt-2.5 flex items-center gap-2 p-2.5 rounded-lg border text-xs transition ${
                        syncNotice.type === "success"
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                            : syncNotice.type === "info"
                              ? "border-[#c29b68]/30 bg-[#1e1a16] text-[#c29b68]"
                              : "border-red-500/30 bg-red-500/10 text-red-400"
                    }`}
                >
                    {syncNotice.type === "success" ? (
                        <Check size={14} className="shrink-0" />
                    ) : syncNotice.type === "info" ? (
                        <BookmarkCheck size={14} className="shrink-0" />
                    ) : (
                        <AlertCircle size={14} className="shrink-0" />
                    )}
                    <span>{syncNotice.text}</span>
                </div>
            )}
        </section>
    );
}
