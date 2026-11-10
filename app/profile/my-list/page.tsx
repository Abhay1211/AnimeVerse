"use client";

import { Bookmark } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import LibraryCard from "../../components/LibraryCard";
import { fetchFavorites, type FavoriteAnimeItem } from "../../lib/favorites";
import {
    buildLibrary,
    countByFilter,
    filterLibrary,
    LIBRARY_TABS,
    STATUS_LABELS,
    type LibraryEntry,
    type LibraryFilter,
} from "../../lib/library";
import {
    setLibraryStatus,
    subscribeSavedAnime,
    unsaveAnime,
    type LibraryStatus,
    type SavedAnimeItem,
} from "../../lib/saved";
import {
    fetchWatchProgress,
    type WatchProgressItem,
} from "../../lib/watchProgress";
import { useAuthUser } from "../../lib/useAuthUser";

export default function MyListPage() {
    const { user, loading: authLoading } = useAuthUser();
    const [filter, setFilter] = useState<LibraryFilter>("all");
    const [savedList, setSavedList] = useState<SavedAnimeItem[] | null>(null);
    const [favorites, setFavorites] = useState<FavoriteAnimeItem[]>([]);
    const [watchProgress, setWatchProgress] = useState<WatchProgressItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [overrides, setOverrides] = useState<Record<string, LibraryStatus>>({});
    const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set());
    const [actionError, setActionError] = useState<string | null>(null);
    const [toast, setToast] = useState<string | null>(null);
    const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const showToast = useCallback((message: string) => {
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        setToast(message);
        toastTimerRef.current = setTimeout(() => {
            setToast(null);
            toastTimerRef.current = null;
        }, 2500);
    }, []);

    useEffect(() => {
        return () => {
            if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        };
    }, []);

    // Subscribe to saved anime and load auxiliary favorites/progress
    useEffect(() => {
        if (authLoading || !user) return;

        // Fetch auxiliary data (favorites and watch progress) for enrichment only
        let cancelled = false;
        Promise.allSettled([
            fetchFavorites(user.uid),
            fetchWatchProgress(user.uid),
        ]).then(([favResult, wpResult]) => {
            if (cancelled) return;
            if (favResult.status === "fulfilled") {
                setFavorites(favResult.value);
            }
            if (wpResult.status === "fulfilled") {
                setWatchProgress(wpResult.value);
            }
        });

        // Real-time Firestore subscription for manually saved list
        const unsubscribe = subscribeSavedAnime(
            user.uid,
            (items) => {
                if (cancelled) return;
                setSavedList(items);
                // Clear any local overrides that now match Firestore
                setOverrides((current) => {
                    let hasChanges = false;
                    const next = { ...current };
                    for (const item of items) {
                        if (next[item.animeId] && next[item.animeId] === item.status) {
                            delete next[item.animeId];
                            hasChanges = true;
                        }
                    }
                    return hasChanges ? next : current;
                });
                setLoading(false);
            },
            (err) => {
                if (cancelled) return;
                if (process.env.NODE_ENV !== "production") {
                    console.error("Failed to subscribe to saved anime:", err);
                }
                setError("Couldn’t load your list. Please check your connection.");
                setLoading(false);
            }
        );

        return () => {
            cancelled = true;
            unsubscribe();
        };
    }, [authLoading, user]);

    // Build unified library entries strictly from user's manual saved items
    const entries = useMemo<LibraryEntry[]>(() => {
        if (!user || !savedList) return [];
        return buildLibrary(savedList, favorites, watchProgress).map((entry) =>
            overrides[entry.animeId]
                ? {
                      ...entry,
                      status: overrides[entry.animeId],
                      statusPinned: true,
                  }
                : entry
        );
    }, [user, savedList, favorites, watchProgress, overrides]);

    const counts = useMemo(() => countByFilter(entries), [entries]);
    const visible = useMemo(
        () => filterLibrary(entries, filter),
        [entries, filter]
    );

    const handleStatusChange = useCallback(
        async (entry: LibraryEntry, status: LibraryStatus) => {
            if (!user || status === entry.status) return;

            const previous = overrides[entry.animeId] ?? entry.status;
            setActionError(null);
            setOverrides((curr) => ({ ...curr, [entry.animeId]: status }));
            setPendingIds((curr) => new Set(curr).add(entry.animeId));

            try {
                await setLibraryStatus(
                    user.uid,
                    {
                        animeId: entry.animeId,
                        title: entry.title,
                        poster: entry.poster,
                    },
                    status
                );
                showToast(`Moved to "${STATUS_LABELS[status]}"`);
            } catch (err) {
                if (process.env.NODE_ENV !== "production") {
                    console.error("Failed to update status:", err);
                }
                setOverrides((curr) => {
                    const next = { ...curr };
                    next[entry.animeId] = previous;
                    return next;
                });
                setActionError("Couldn’t update that title. Please try again.");
            } finally {
                setPendingIds((curr) => {
                    const next = new Set(curr);
                    next.delete(entry.animeId);
                    return next;
                });
            }
        },
        [overrides, showToast, user]
    );

    const handleRemove = useCallback(
        async (entry: LibraryEntry) => {
            if (!user) return;

            setActionError(null);
            setPendingIds((curr) => new Set(curr).add(entry.animeId));

            // Optimistic removal from state
            setSavedList((curr) =>
                curr ? curr.filter((item) => item.animeId !== entry.animeId) : []
            );
            setOverrides((curr) => {
                const next = { ...curr };
                delete next[entry.animeId];
                return next;
            });

            try {
                await unsaveAnime(user.uid, entry.animeId);
                showToast(`Removed "${entry.title}" from your list`);
            } catch (err) {
                if (process.env.NODE_ENV !== "production") {
                    console.error("Failed to remove anime from list:", err);
                }
                setActionError("Couldn’t remove that title. Please try again.");
            } finally {
                setPendingIds((curr) => {
                    const next = new Set(curr);
                    next.delete(entry.animeId);
                    return next;
                });
            }
        },
        [showToast, user]
    );

    const isDisplayLoading = authLoading || (!!user && loading && savedList === null);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
                <div>
                    <div className="flex items-center gap-2">
                        <Bookmark className="text-cyan-400" size={22} />
                        <h1 className="font-mono text-xl font-bold tracking-tight text-white">
                            MY LIST
                        </h1>
                    </div>
                    <p className="font-mono text-xs text-white/40 mt-1">
                        Organize your personal anime library across watching shelves.
                    </p>
                </div>

                <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-md border border-cyan-400/20 bg-cyan-950/30 text-cyan-300 self-start sm:self-auto shadow-[0_0_10px_rgba(6,182,212,0.15)]">
                    {entries.length} {entries.length === 1 ? "TITLE" : "TITLES"}
                </span>
            </div>

            {/* Filter Tabs */}
            <nav className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3" aria-label="List categories">
                {LIBRARY_TABS.map((tab) => {
                    const active = filter === tab.key;
                    return (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() => setFilter(tab.key)}
                            aria-pressed={active}
                            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg font-mono text-xs font-semibold transition ${
                                active
                                    ? "bg-white text-black shadow-[0_0_18px_rgba(6,182,212,0.4)]"
                                    : "bg-[#060913]/70 text-white/60 hover:bg-[#060913] hover:border-cyan-400/30 hover:text-cyan-200 border border-white/10"
                            }`}
                        >
                            <span>{tab.label}</span>
                            <span
                                className={`text-[10px] px-1.5 py-0.2 rounded ${
                                    active
                                        ? "bg-black/20 text-black font-bold"
                                        : "border border-cyan-400/25 bg-cyan-950/30 text-cyan-300"
                                }`}
                            >
                                {counts[tab.key]}
                            </span>
                        </button>
                    );
                })}
            </nav>

            {actionError && (
                <p className="profile-dashboard-error" role="alert">
                    {actionError}
                </p>
            )}

            {error && (
                <p className="profile-dashboard-error" role="alert">
                    {error}
                </p>
            )}

            {isDisplayLoading ? (
                <div className="profile-panel-loading py-16">
                    <span>LOADING LIST…</span>
                </div>
            ) : visible.length === 0 ? (
                <div className="border border-cyan-400/20 rounded-2xl bg-[#060913]/85 p-12 text-center my-6 backdrop-blur-md shadow-[0_12px_40px_rgba(0,0,0,0.5)]">
                    <Bookmark
                        size={44}
                        className="mx-auto text-cyan-400/30 mb-3"
                    />
                    {entries.length === 0 ? (
                        <>
                            <h3 className="font-mono text-base font-bold mb-1 text-white">
                                Your List Is Empty
                            </h3>
                            <p className="font-mono text-xs text-white/40 mb-6 max-w-sm mx-auto leading-relaxed">
                                Open any anime details page and click &quot;Add to List&quot; to build your personal library.
                            </p>
                            <Link
                                href="/anime"
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-cyan-400 bg-white text-black font-mono text-xs font-bold shadow-[0_0_20px_rgba(6,182,212,0.35)] hover:bg-cyan-50 hover:shadow-[0_0_28px_rgba(6,182,212,0.5)] transition"
                            >
                                BROWSE ANIME →
                            </Link>
                        </>
                    ) : (
                        <>
                            <h3 className="font-mono text-base font-bold mb-1 text-white">
                                No Titles in &quot;{filter === "all" ? "List" : STATUS_LABELS[filter]}&quot;
                            </h3>
                            <p className="font-mono text-xs text-white/40 mb-4 max-w-sm mx-auto">
                                You don&apos;t have any anime sorted into this shelf yet.
                            </p>
                            <button
                                type="button"
                                onClick={() => setFilter("all")}
                                className="font-mono text-xs text-cyan-300 hover:text-cyan-200 underline underline-offset-4"
                            >
                                View all titles ({entries.length}) →
                            </button>
                        </>
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
                    {visible.map((entry) => (
                        <LibraryCard
                            key={entry.animeId}
                            entry={entry}
                            pending={pendingIds.has(entry.animeId)}
                            onStatusChange={handleStatusChange}
                            onRemove={handleRemove}
                        />
                    ))}
                </div>
            )}

            {toast && (
                <div className="anime-detail-toast" role="status">
                    {toast}
                </div>
            )}
        </div>
    );
}
