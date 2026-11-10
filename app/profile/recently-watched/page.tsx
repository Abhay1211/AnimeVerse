"use client";

import { ArrowRight, Clock3, Play, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import ConfirmModal from "../../components/ConfirmModal";
import { formatExactWatchTimestamp, formatMinutes } from "../../lib/dateFormat";
import {
    clearRecentlyViewed,
    fetchRecentlyViewed,
    removeRecentlyViewed,
} from "../../lib/recentlyViewed";
import { useAuthUser } from "../../lib/useAuthUser";
import { fetchWatchProgress } from "../../lib/watchProgress";

interface RecentlyWatchedCard {
    animeId: string;
    title: string;
    poster: string;
    episode: number | null;
    currentTime: number | null;
    duration: number | null;
    audio?: "sub" | "dub";
    provider?: string;
    lastWatchedAt: number | null;
}

export default function RecentlyWatchedPage() {
    const { user } = useAuthUser();
    const [items, setItems] = useState<RecentlyWatchedCard[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [pendingRemoval, setPendingRemoval] =
        useState<RecentlyWatchedCard | null>(null);
    const [clearingAll, setClearingAll] = useState(false);

    useEffect(() => {
        if (!user) return;

        let cancelled = false;

        Promise.all([
            fetchRecentlyViewed(user.uid),
            fetchWatchProgress(user.uid),
        ])
            .then(([recentList, progressList]) => {
                if (cancelled) return;

                const progressMap = new Map(
                    progressList.map((entry) => [entry.animeId, entry])
                );

                const enrichedRecent: RecentlyWatchedCard[] = recentList.map(
                    (item) => {
                        const prog = progressMap.get(item.animeId);
                        const lastWatchedAt =
                            prog?.updatedAt && item.watchedAt
                                ? Math.max(item.watchedAt, prog.updatedAt)
                                : (prog?.updatedAt ?? item.watchedAt ?? null);

                        return {
                            animeId: item.animeId,
                            title: item.title,
                            poster: item.poster,
                            episode: prog?.episode ?? null,
                            currentTime: prog?.currentTime ?? null,
                            duration: prog?.duration ?? null,
                            audio: prog?.audio,
                            provider: prog?.provider,
                            lastWatchedAt,
                        };
                    }
                );

                // Reverse chronological ordering (newest watch activity first)
                enrichedRecent.sort((a, b) => {
                    const timeA = a.lastWatchedAt ?? 0;
                    const timeB = b.lastWatchedAt ?? 0;
                    return timeB - timeA;
                });

                setItems(enrichedRecent);
                setLoading(false);
            })
            .catch((err) => {
                if (cancelled) return;
                if (process.env.NODE_ENV !== "production") {
                    console.error("Failed to load recently watched:", err);
                }
                setError("Couldn’t load recently watched. Please try again.");
                setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [user]);

    const handleConfirmRemoval = async () => {
        if (!user || !pendingRemoval) return;
        const target = pendingRemoval;

        try {
            await removeRecentlyViewed(user.uid, target.animeId);
            setItems((curr) =>
                curr.filter((item) => item.animeId !== target.animeId)
            );
            setPendingRemoval(null);
        } catch {
            throw new Error("Couldn’t remove item from history. Please try again.");
        }
    };

    const handleConfirmClearAll = async () => {
        if (!user) return;

        try {
            await clearRecentlyViewed(user.uid);
            setItems([]);
            setClearingAll(false);
        } catch {
            throw new Error("Couldn’t clear watch history. Please try again.");
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
                <div>
                    <div className="flex items-center gap-2">
                        <Clock3 className="text-cyan-400" size={22} />
                        <h1 className="font-mono text-xl font-bold tracking-tight text-white uppercase">
                            RECENTLY WATCHED
                        </h1>
                    </div>
                    <p className="font-mono text-xs text-white/40 mt-1">
                        Your latest anime watching activity.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-md border border-cyan-400/20 bg-cyan-400/10 text-cyan-400 shadow-[0_0_10px_rgba(6,182,212,0.15)]">
                        {items.length} {items.length === 1 ? "ANIME" : "ANIMES"}
                    </span>

                    {items.length > 0 && (
                        <button
                            type="button"
                            onClick={() => setClearingAll(true)}
                            className="font-mono text-xs text-red-400 hover:text-red-300 border border-red-500/20 hover:border-red-500/40 bg-red-500/10 px-3 py-1 rounded-md transition inline-flex items-center gap-1.5 cursor-pointer"
                        >
                            <Trash2 size={13} /> Clear All
                        </button>
                    )}
                </div>
            </div>

            {error && (
                <p className="profile-dashboard-error" role="alert">
                    {error}
                </p>
            )}

            {loading ? (
                <div className="profile-panel-loading py-16">
                    <span>LOADING RECENT ACTIVITY…</span>
                </div>
            ) : items.length === 0 ? (
                <div className="border border-white/10 rounded-2xl bg-[#060913]/90 backdrop-blur-xl p-10 text-center my-6 shadow-2xl">
                    <Clock3 size={40} className="mx-auto text-cyan-400/40 mb-3" />
                    <h2 className="font-mono text-sm font-bold text-white mb-1">
                        Your recently watched anime will appear here.
                    </h2>
                    <p className="font-mono text-xs text-white/40 mb-5 max-w-sm mx-auto leading-relaxed">
                        Watch an episode or explore anime to see your recent watch activity organized chronologically.
                    </p>
                    <Link
                        href="/anime"
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-black font-mono text-xs font-bold hover:bg-neutral-200 hover:shadow-[0_0_20px_rgba(6,182,212,0.35)] transition"
                    >
                        EXPLORE ANIME <ArrowRight size={13} />
                    </Link>
                </div>
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
                    {items.map((item) => (
                        <div
                            key={item.animeId}
                            className="group relative flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#060913] transition hover:border-cyan-400/40 hover:shadow-[0_0_24px_rgba(6,182,212,0.15)]"
                        >
                            {/* Media Poster */}
                            <div className="relative aspect-[3/4] w-full overflow-hidden bg-neutral-900">
                                {item.poster ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={item.poster}
                                        alt=""
                                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                    />
                                ) : (
                                    <div className="h-full w-full bg-neutral-800" />
                                )}

                                {/* Gradient overlay */}
                                <div className="absolute inset-0 bg-gradient-to-t from-[#060913] via-black/20 to-black/20" />

                                {/* Play icon overlay on hover */}
                                <Link
                                    href={
                                        item.episode
                                            ? `/anime/${encodeURIComponent(
                                                  item.animeId
                                              )}/watch?episode=${item.episode}&type=${
                                                  item.audio ?? "sub"
                                              }${
                                                  item.provider
                                                      ? `&provider=${encodeURIComponent(
                                                            item.provider
                                                        )}`
                                                      : ""
                                              }`
                                            : `/anime/${encodeURIComponent(
                                                  item.animeId
                                              )}`
                                    }
                                    className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition duration-200"
                                    aria-label={`Watch ${item.title}`}
                                >
                                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-cyan-400/20 text-cyan-400 border border-cyan-400/40 shadow-[0_0_16px_rgba(6,182,212,0.5)] backdrop-blur-md transition hover:scale-110">
                                        <Play
                                            size={18}
                                            fill="currentColor"
                                            className="ml-0.5"
                                        />
                                    </span>
                                </Link>

                                {/* Episode badge in top-left */}
                                {item.episode !== null && (
                                    <div className="absolute left-2.5 top-2.5">
                                        <span className="rounded bg-[#060913]/80 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-400 backdrop-blur-md border border-cyan-400/30 shadow-[0_0_8px_rgba(6,182,212,0.2)]">
                                            EP {item.episode}
                                        </span>
                                    </div>
                                )}

                                {/* Individual delete control [ X ] */}
                                <button
                                    type="button"
                                    onClick={() => setPendingRemoval(item)}
                                    className="absolute right-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-[#060913]/80 text-white/70 backdrop-blur-md transition hover:border-red-400/40 hover:bg-red-500/20 hover:text-red-400 cursor-pointer"
                                    aria-label={`Remove ${item.title} from recently watched`}
                                    title="Remove from Recently Watched"
                                >
                                    <X size={14} />
                                </button>
                            </div>

                            {/* Content Details */}
                            <div className="flex flex-1 flex-col justify-between p-3.5 space-y-3">
                                <div className="space-y-1">
                                    {item.episode !== null && (
                                        <span className="font-mono text-[11px] font-semibold text-cyan-400/70 block">
                                            Episode {item.episode}
                                        </span>
                                    )}

                                    <Link
                                        href={`/anime/${encodeURIComponent(
                                            item.animeId
                                        )}`}
                                        className="line-clamp-1 font-mono text-xs sm:text-sm font-bold text-white hover:text-cyan-400 transition block"
                                        title={item.title}
                                    >
                                        {item.title}
                                    </Link>

                                    {/* Optional playback progress */}
                                    {item.currentTime !== null &&
                                        item.currentTime > 0 &&
                                        item.duration !== null &&
                                        item.duration > 0 && (
                                            <span className="font-mono text-[10px] text-white/40 block">
                                                Position:{" "}
                                                {formatMinutes(item.currentTime)} /{" "}
                                                {formatMinutes(item.duration)}
                                            </span>
                                        )}
                                </div>

                                {/* Exact Last Watched timestamp */}
                                <div className="pt-2 border-t border-white/10 space-y-0.5">
                                    <span className="font-mono text-[9px] uppercase tracking-wider text-white/40 block">
                                        Last watched:
                                    </span>
                                    <time className="font-mono text-[11px] font-medium text-white/85 block leading-snug">
                                        {formatExactWatchTimestamp(
                                            item.lastWatchedAt
                                        )}
                                    </time>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Individual Remove Modal */}
            <ConfirmModal
                open={pendingRemoval !== null}
                tone="danger"
                title="Remove from Recently Watched?"
                description={
                    pendingRemoval
                        ? `"${pendingRemoval.title}" will be removed from your recently watched activity.`
                        : "This anime will be removed from recently watched."
                }
                confirmLabel="Remove"
                busyLabel="Removing…"
                onConfirm={handleConfirmRemoval}
                onClose={() => setPendingRemoval(null)}
            />

            {/* Clear All Modal */}
            <ConfirmModal
                open={clearingAll}
                tone="danger"
                title="Clear All Recently Watched?"
                description="Are you sure you want to clear your entire recently watched history? This action cannot be undone."
                confirmLabel="Clear All"
                busyLabel="Clearing…"
                onConfirm={handleConfirmClearAll}
                onClose={() => setClearingAll(false)}
            />
        </div>
    );
}
