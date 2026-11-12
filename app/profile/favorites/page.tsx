"use client";

import { ArrowRight, Heart, Play, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import ConfirmModal from "../../components/ConfirmModal";
import { ProfileCardSkeleton } from "../../components/ui/AnimeSkeletons";
import {
    fetchFavorites,
    removeFavorite,
    type FavoriteAnimeItem,
} from "../../lib/favorites";
import { useAuthUser } from "../../lib/useAuthUser";

function relativeTime(timestamp: number | null): string {
    if (!timestamp) return "Recently";
    const minutes = Math.floor(Math.max(0, Date.now() - timestamp) / 60000);
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return days === 1 ? "Yesterday" : `${days}d ago`;
}

export default function FavoritesPage() {
    const { user } = useAuthUser();
    const [items, setItems] = useState<FavoriteAnimeItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [pendingRemoval, setPendingRemoval] =
        useState<FavoriteAnimeItem | null>(null);

    useEffect(() => {
        if (!user) return;

        let cancelled = false;
        fetchFavorites(user.uid)
            .then((res) => {
                if (!cancelled) {
                    setItems(res);
                    setLoading(false);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    if (process.env.NODE_ENV !== "production") {
                        console.error("Failed to load favorites:", err);
                    }
                    setError("Couldn’t load favorites. Please try again.");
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
            await removeFavorite(user.uid, target.animeId);
            setItems((curr) =>
                curr.filter((item) => item.animeId !== target.animeId)
            );
            setPendingRemoval(null);
        } catch {
            throw new Error("Couldn’t remove from favorites. Please try again.");
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
                <div>
                    <div className="flex items-center gap-2">
                        <Heart className="text-rose-500 fill-rose-500" size={22} />
                        <h1 className="font-mono text-xl font-bold tracking-tight text-white">
                            FAVORITES
                        </h1>
                    </div>
                    <p className="font-mono text-xs text-white/40 mt-1">
                        Your hand-picked favorite anime series and movies.
                    </p>
                </div>

                <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-md border border-rose-500/30 bg-rose-500/10 text-rose-400 self-start sm:self-auto shadow-[0_0_10px_rgba(244,63,94,0.15)]">
                    {items.length} {items.length === 1 ? "FAVORITE" : "FAVORITES"}
                </span>
            </div>

            {error && (
                <p className="profile-dashboard-error" role="alert">
                    {error}
                </p>
            )}

            {loading ? (
                <div
                    className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4"
                    role="status"
                    aria-label="Loading favorites"
                >
                    <span className="sr-only">Loading favorites...</span>
                    {Array.from({ length: 6 }, (_, i) => (
                        <ProfileCardSkeleton key={i} aspect="poster" />
                    ))}
                </div>
            ) : items.length === 0 ? (
                <div className="border border-[#2e2720] rounded-xl bg-[#171411] p-12 text-center my-6">
                    <Heart
                        size={44}
                        className="mx-auto text-rose-500/30 mb-3"
                    />
                    <h3 className="font-mono text-base font-bold mb-1 text-[#f5f0e8]">
                        No Favorites Added Yet
                    </h3>
                    <p className="font-mono text-xs text-[#a89f91] mb-6 max-w-sm mx-auto leading-relaxed">
                        Tap the heart icon on any anime page to star your top picks and keep them accessible here.
                    </p>
                    <Link
                        href="/anime"
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#c29b68] text-[#0f0d0b] font-mono text-xs font-semibold hover:bg-[#d4a373] transition"
                    >
                        EXPLORE ANIME <ArrowRight size={14} />
                    </Link>
                </div>
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
                    {items.map((item) => (
                        <div
                            key={item.animeId}
                            className="group relative flex flex-col overflow-hidden rounded-xl border border-[#2e2720] bg-[#171411] transition hover:border-[#6e665b]"
                        >
                            {/* Poster image */}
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

                                <div className="absolute inset-0 bg-gradient-to-t from-[#171411] via-transparent to-black/30 opacity-70 group-hover:opacity-90 transition" />

                                {/* Heart badge */}
                                <div className="absolute left-2.5 top-2.5 flex items-center justify-center h-6 w-6 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-400">
                                    <Heart size={13} fill="currentColor" />
                                </div>

                                {/* Remove button */}
                                <button
                                    type="button"
                                    onClick={() => setPendingRemoval(item)}
                                    className="absolute right-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-[#2e2720] bg-[#171411] text-[#a89f91] transition hover:bg-red-500/20 hover:border-red-400/40 hover:text-red-400 opacity-0 group-hover:opacity-100 cursor-pointer"
                                    aria-label={`Remove ${item.title} from favorites`}
                                    title="Remove from favorites"
                                >
                                    <Trash2 size={12} />
                                </button>

                                {/* Play button hover link */}
                                <Link
                                    href={`/anime/${encodeURIComponent(item.animeId)}`}
                                    className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition"
                                    aria-label={`Open ${item.title}`}
                                >
                                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#c29b68] text-[#0f0d0b] border border-[#c29b68] shadow-lg transition hover:scale-110 hover:bg-[#d4a373]">
                                        <Play size={16} fill="currentColor" className="ml-0.5" />
                                    </span>
                                </Link>
                            </div>

                            {/* Details */}
                            <div className="p-2.5 flex flex-col justify-between flex-1">
                                <Link
                                    href={`/anime/${encodeURIComponent(item.animeId)}`}
                                    className="line-clamp-2 font-mono text-xs font-bold text-[#f5f0e8] hover:text-[#c29b68] transition"
                                    title={item.title}
                                >
                                    {item.title}
                                </Link>

                                <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-[#6e665b]">
                                    <span>Added {relativeTime(item.favoritedAt)}</span>
                                    <Link
                                        href={`/anime/${encodeURIComponent(item.animeId)}`}
                                        className="hover:text-[#c29b68] transition"
                                    >
                                        VIEW →
                                    </Link>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Remove Modal */}
            <ConfirmModal
                open={pendingRemoval !== null}
                tone="danger"
                title="Remove from Favorites?"
                description={
                    pendingRemoval
                        ? `"${pendingRemoval.title}" will be removed from your favorites list.`
                        : "This anime will be removed from favorites."
                }
                confirmLabel="Remove"
                busyLabel="Removing…"
                onConfirm={handleConfirmRemoval}
                onClose={() => setPendingRemoval(null)}
            />
        </div>
    );
}
