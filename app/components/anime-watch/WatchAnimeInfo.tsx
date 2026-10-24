"use client";

import Link from "next/link";
import { AlertCircle, BookmarkCheck, Check, RefreshCw } from "lucide-react";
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
    syncLoading,
    syncNotice,
    onManualSync,
}: WatchAnimeInfoProps) {
    return (
        <section className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
            <div className="flex gap-3">
                <Link
                    href={`/anime/${animeId}`}
                    className="relative h-24 w-16 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-neutral-900 sm:h-28 sm:w-20"
                >
                    {anime.poster && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                            src={anime.poster}
                            alt=""
                            className="h-full w-full object-cover"
                        />
                    )}
                </Link>

                <div className="min-w-0 flex-1 pt-0.5">
                    {formatScore(anime.score) && (
                        <span className="mb-1.5 inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white/80">
                            <span
                                className="text-amber-400"
                                aria-hidden="true"
                            >
                                ★
                            </span>
                            {formatScore(anime.score)}
                        </span>
                    )}

                    <Link
                        href={`/anime/${animeId}`}
                        className="line-clamp-2 block font-mono text-sm font-bold leading-snug text-white transition hover:text-white/80 sm:text-base"
                    >
                        {anime.title}
                    </Link>
                </div>
            </div>

            {anime.genres.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                    {anime.genres.slice(0, 6).map((genre) => (
                        <span
                            key={genre}
                            className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-white/60"
                        >
                            {genre}
                        </span>
                    ))}
                </div>
            )}

            {anime.description && (
                <p className="mt-3 line-clamp-3 font-mono text-[11px] leading-relaxed text-white/50">
                    {plainDescription(anime.description)}
                </p>
            )}

            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 pt-3">
                <div>
                    <p className="font-mono text-[9px] uppercase tracking-wider text-white/35">
                        Format
                    </p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-white/80">
                        {anime.type || "—"}
                    </p>
                </div>

                {anime.year && (
                    <div>
                        <p className="font-mono text-[9px] uppercase tracking-wider text-white/35">
                            Year
                        </p>
                        <p className="mt-0.5 font-mono text-xs font-semibold text-white/80">
                            {anime.year}
                        </p>
                    </div>
                )}

                {anime.episodes != null &&
                    anime.type?.toUpperCase() !== "MOVIE" && (
                        <div>
                            <p className="font-mono text-[9px] uppercase tracking-wider text-white/35">
                                Episodes
                            </p>
                            <p className="mt-0.5 font-mono text-xs font-semibold text-white/80">
                                {anime.episodes} eps
                            </p>
                        </div>
                    )}

                {/* `mainStudios` (edge-level isMain, see
                    app/data/anime.ts) excludes producers/
                    publishers; falls back to the older
                    full `studios` list if ever empty. */}
                {(anime.mainStudios[0] ?? anime.studios[0]) && (
                    <div>
                        <p className="font-mono text-[9px] uppercase tracking-wider text-white/35">
                            Studio
                        </p>
                        <p className="mt-0.5 font-mono text-xs font-semibold text-white/80">
                            {anime.mainStudios[0] ?? anime.studios[0]}
                        </p>
                    </div>
                )}
            </div>

            {/* AniList sync action bar */}
            {isAniListConnected && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-white/10 bg-white/[0.02] p-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                        <span className="inline-flex h-2 w-2 rounded-full bg-[#02A9FF]" aria-hidden="true" />
                        <div className="flex flex-col min-w-0">
                            <span className="font-mono text-[11px] font-medium text-white/80 truncate">
                                AniList Auto-Sync Active
                            </span>
                            <span className="font-mono text-[10px] text-white/40 truncate">
                                Progress synchronizes automatically as you watch
                            </span>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onManualSync}
                        disabled={syncLoading}
                        title="Sync now manually if needed"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-white/10 bg-white/[0.04] text-white/70 hover:text-[#02A9FF] hover:border-[#02A9FF]/40 hover:bg-[#02A9FF]/10 transition font-mono text-xs font-medium disabled:opacity-50 cursor-pointer"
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
                    className={`mt-2.5 flex items-center gap-2 p-2.5 rounded-lg border font-mono text-xs transition ${
                        syncNotice.type === "success"
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                            : syncNotice.type === "info"
                              ? "border-[#02A9FF]/30 bg-[#02A9FF]/10 text-[#02A9FF]"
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
