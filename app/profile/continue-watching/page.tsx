"use client";

import { ArrowRight, Play, PlayCircle, RotateCcw, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import ConfirmModal from "../../components/ConfirmModal";
import { formatMinutes } from "../../lib/dateFormat";
import { useAuthUser } from "../../lib/useAuthUser";
import {
    clearWatchProgress,
    fetchWatchProgress,
    removeWatchProgress,
    type WatchProgressItem,
} from "../../lib/watchProgress";

export default function ContinueWatchingPage() {
    const { user } = useAuthUser();
    const [items, setItems] = useState<WatchProgressItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [pendingRemoval, setPendingRemoval] =
        useState<WatchProgressItem | null>(null);
    const [clearingAll, setClearingAll] = useState(false);

    useEffect(() => {
        if (!user) return;

        let cancelled = false;
        fetchWatchProgress(user.uid)
            .then((res) => {
                if (!cancelled) {
                    setItems(res);
                    setLoading(false);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    if (process.env.NODE_ENV !== "production") {
                        console.error("Failed to load continue watching:", err);
                    }
                    setError("Couldn’t load watch progress. Please try again.");
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [user]);

    const handleConfirmRemoval = async () => {
        if (!user || !pendingRemoval) return;
        const target = pendingRemoval;

        try {
            await removeWatchProgress(user.uid, target.animeId);
            setItems((curr) =>
                curr.filter((item) => item.animeId !== target.animeId)
            );
            setPendingRemoval(null);
        } catch {
            throw new Error("Couldn’t remove item. Please try again.");
        }
    };

    const handleConfirmClearAll = async () => {
        if (!user) return;

        try {
            await clearWatchProgress(user.uid);
            setItems([]);
            setClearingAll(false);
        } catch {
            throw new Error("Couldn’t clear progress. Please try again.");
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
                <div>
                    <div className="flex items-center gap-2">
                        <PlayCircle className="text-white/70" size={22} />
                        <h1 className="font-mono text-xl font-bold tracking-tight text-white uppercase">
                            CONTINUE WATCHING
                        </h1>
                    </div>
                    <p className="font-mono text-xs text-white/40 mt-1">
                        Resume your anime exactly where you left off.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-md border border-white/10 bg-white/[0.04] text-white/70">
                        {items.length} {items.length === 1 ? "TITLE" : "TITLES"}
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
                    <span>LOADING WATCH PROGRESS…</span>
                </div>
            ) : items.length === 0 ? (
                <div className="border border-white/10 rounded-xl bg-white/[0.02] p-10 text-center my-6">
                    <PlayCircle
                        size={40}
                        className="mx-auto text-white/20 mb-3"
                    />
                    <h2 className="font-mono text-sm font-bold mb-1 text-white">
                        No anime to resume yet.
                    </h2>
                    <p className="font-mono text-xs text-white/40 mb-5 max-w-sm mx-auto leading-relaxed">
                        Whenever you start watching an anime on AnimeVerse, your progress is automatically saved here so you can easily resume anytime.
                    </p>
                    <Link
                        href="/anime"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/20 bg-white/10 text-white font-mono text-xs font-bold hover:bg-white/20 transition"
                    >
                        BROWSE ANIME <ArrowRight size={13} />
                    </Link>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                    {items.map((item) => {
                        const percent =
                            item.duration &&
                            item.duration > 0 &&
                            item.currentTime !== null
                                ? Math.min(
                                      100,
                                      Math.max(
                                          0,
                                          Math.round(
                                              (item.currentTime /
                                                  item.duration) *
                                                  100
                                          )
                                      )
                                  )
                                : 0;

                        const isFinished = item.completed || percent >= 95;

                        return (
                            <div
                                key={item.animeId}
                                className="group relative flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0c0c0c] transition hover:border-white/25 hover:shadow-xl hover:shadow-black/50"
                            >
                                {/* Media Thumbnail */}
                                <div className="relative aspect-video w-full overflow-hidden bg-neutral-900">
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
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/20" />

                                    {/* Play icon overlay on hover */}
                                    <Link
                                        href={`/anime/${encodeURIComponent(
                                            item.animeId
                                        )}/watch?episode=${item.episode}&type=sub`}
                                        className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition duration-200"
                                        aria-label={`Watch ${item.title}`}
                                    >
                                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/25 text-white backdrop-blur-md transition hover:scale-110">
                                            {isFinished ? (
                                                <RotateCcw size={20} />
                                            ) : (
                                                <Play
                                                    size={20}
                                                    fill="currentColor"
                                                    className="ml-0.5"
                                                />
                                            )}
                                        </span>
                                    </Link>

                                    {/* Badges */}
                                    <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                                        <span className="rounded bg-black/60 px-2 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur-md border border-white/15">
                                            EP {item.episode}
                                        </span>
                                        {isFinished && (
                                            <span className="rounded bg-emerald-500/80 px-1.5 py-0.5 font-mono text-[9px] font-bold text-black uppercase">
                                                FINISHED
                                            </span>
                                        )}
                                    </div>

                                    {/* Remove button */}
                                    <button
                                        type="button"
                                        onClick={() => setPendingRemoval(item)}
                                        className="absolute right-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white/70 backdrop-blur-md transition hover:bg-black hover:text-white cursor-pointer"
                                        aria-label={`Remove ${item.title} from progress`}
                                        title="Remove from Continue Watching"
                                    >
                                        <X size={14} />
                                    </button>

                                    {/* Progress Bar */}
                                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
                                        <div
                                            className={`h-full ${
                                                isFinished
                                                    ? "bg-emerald-400"
                                                    : "bg-white"
                                            }`}
                                            style={{
                                                width: `${
                                                    isFinished ? 100 : percent
                                                }%`,
                                            }}
                                        />
                                    </div>
                                </div>

                                {/* Content Details */}
                                <div className="flex flex-1 flex-col justify-between p-3.5">
                                    <div>
                                        <Link
                                            href={`/anime/${encodeURIComponent(
                                                item.animeId
                                            )}`}
                                            className="line-clamp-1 font-mono text-sm font-bold text-white hover:text-white/80 transition"
                                            title={item.title}
                                        >
                                            {item.title}
                                        </Link>

                                        <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-white/50">
                                            <span>
                                                {isFinished
                                                    ? "Watched full episode"
                                                    : `${formatMinutes(
                                                          item.currentTime
                                                      )} of ${formatMinutes(
                                                          item.duration
                                                      )} (${percent}%)`}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Action button */}
                                    <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between">
                                        <Link
                                            href={`/anime/${encodeURIComponent(
                                                item.animeId
                                            )}/watch?episode=${item.episode}&type=sub`}
                                            className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-white/90 hover:text-white transition"
                                        >
                                            {isFinished ? (
                                                <>
                                                    <RotateCcw size={13} />
                                                    REWATCH EP {item.episode}
                                                </>
                                            ) : (
                                                <>
                                                    <Play size={13} fill="currentColor" />
                                                    RESUME EP {item.episode}
                                                </>
                                            )}
                                        </Link>

                                        <Link
                                            href={`/anime/${encodeURIComponent(
                                                item.animeId
                                            )}`}
                                            className="font-mono text-[10px] text-white/40 hover:text-white/70 transition"
                                        >
                                            DETAILS →
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Remove Modal */}
            <ConfirmModal
                open={pendingRemoval !== null}
                tone="danger"
                title="Remove from Continue Watching?"
                description={
                    pendingRemoval
                        ? `"${pendingRemoval.title}" Episode ${pendingRemoval.episode} will be removed from your Continue Watching queue.`
                        : "This episode will be removed from Continue Watching."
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
                title="Clear All Watch Progress?"
                description="Are you sure you want to clear your entire Continue Watching list? This action cannot be undone."
                confirmLabel="Clear All"
                busyLabel="Clearing…"
                onConfirm={handleConfirmClearAll}
                onClose={() => setClearingAll(false)}
            />
        </div>
    );
}
