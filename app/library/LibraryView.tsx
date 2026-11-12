"use client";

import { Bookmark } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import AnimeNavbar from "../components/AnimeNavbar";
import LibraryCard from "../components/LibraryCard";
import { AnimeCardSkeleton } from "../components/ui/AnimeSkeletons";
import { fetchFavorites, type FavoriteAnimeItem } from "../lib/favorites";
import {
    buildLibrary,
    countByFilter,
    filterLibrary,
    isLibraryFilter,
    LIBRARY_TABS,
    STATUS_LABELS,
    type LibraryEntry,
    type LibraryFilter,
} from "../lib/library";
import {
    setLibraryStatus,
    subscribeSavedAnime,
    unsaveAnime,
    type LibraryStatus,
    type SavedAnimeItem,
} from "../lib/saved";
import { useAuthUser } from "../lib/useAuthUser";
import {
    fetchWatchProgress,
    type WatchProgressItem,
} from "../lib/watchProgress";

export default function LibraryView() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { user, loading: authLoading } = useAuthUser();

    const paramFilter = searchParams.get("filter");
    const [filter, setFilter] = useState<LibraryFilter>(
        isLibraryFilter(paramFilter) ? paramFilter : "all"
    );

    const [savedList, setSavedList] = useState<SavedAnimeItem[] | null>(null);
    const [favorites, setFavorites] = useState<FavoriteAnimeItem[]>([]);
    const [watchProgress, setWatchProgress] = useState<WatchProgressItem[]>([]);
    const [loadState, setLoadState] = useState<"loading" | "ready" | "error">(
        "loading"
    );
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

    useEffect(() => {
        if (authLoading) return;
        if (!user) {
            router.replace("/auth");
            return;
        }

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

        const unsubscribe = subscribeSavedAnime(
            user.uid,
            (items) => {
                if (cancelled) return;
                setSavedList(items);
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
                setLoadState("ready");
            },
            (error) => {
                if (cancelled) return;
                if (process.env.NODE_ENV !== "production") {
                    console.error("Failed to load library:", error);
                }
                setLoadState("error");
            }
        );

        return () => {
            cancelled = true;
            unsubscribe();
        };
    }, [authLoading, router, user]);

    const entries = useMemo<LibraryEntry[]>(() => {
        if (!savedList) return [];
        return buildLibrary(savedList, favorites, watchProgress).map((entry) =>
            overrides[entry.animeId]
                ? { ...entry, status: overrides[entry.animeId], statusPinned: true }
                : entry
        );
    }, [savedList, favorites, watchProgress, overrides]);

    const counts = useMemo(() => countByFilter(entries), [entries]);
    const visible = useMemo(
        () => filterLibrary(entries, filter),
        [entries, filter]
    );

    const selectTab = useCallback(
        (key: LibraryFilter) => {
            setFilter(key);
            router.replace(key === "all" ? "/library" : `/library?filter=${key}`, {
                scroll: false,
            });
        },
        [router]
    );

    const handleStatusChange = useCallback(
        async (entry: LibraryEntry, status: LibraryStatus) => {
            if (!user || status === entry.status) return;

            const previous = overrides[entry.animeId] ?? entry.status;
            setActionError(null);
            setOverrides((current) => ({ ...current, [entry.animeId]: status }));
            setPendingIds((current) => new Set(current).add(entry.animeId));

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
            } catch (error) {
                if (process.env.NODE_ENV !== "production") {
                    console.error("Failed to set library status:", error);
                }
                setOverrides((current) => {
                    const next = { ...current };
                    next[entry.animeId] = previous;
                    return next;
                });
                setActionError("Couldn’t update that title. Please try again.");
            } finally {
                setPendingIds((current) => {
                    const next = new Set(current);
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

    const totalTitles = entries.length;
    const view = authLoading || !user ? "loading" : loadState;

    return (
        <>
            <AnimeNavbar />
            <main className="library-page">
                <header className="library-header">
                    <span className="library-header-icon" aria-hidden="true">
                        <Bookmark size={20} />
                    </span>
                    <div>
                        <h1>My List</h1>
                        <p>
                            {totalTitles} {totalTitles === 1 ? "title" : "titles"}
                            <span> · synced to your account</span>
                        </p>
                    </div>
                </header>

                <nav className="library-tabs" aria-label="Library shelves">
                    {LIBRARY_TABS.map((tab) => (
                        <button
                            key={tab.key}
                            type="button"
                            className={`library-tab ${filter === tab.key ? "is-active" : ""}`}
                            onClick={() => selectTab(tab.key)}
                        >
                            <span>{tab.label}</span>
                            <span className="library-tab-count">
                                {counts[tab.key]}
                            </span>
                        </button>
                    ))}
                </nav>

                {actionError && (
                    <p className="library-feedback is-error" role="alert">
                        {actionError}
                    </p>
                )}

                {view === "loading" && (
                    <div
                        className="library-grid"
                        role="status"
                        aria-live="polite"
                        aria-busy="true"
                        aria-label="Loading your anime library"
                    >
                        <span className="sr-only">Loading your anime library...</span>
                        {Array.from({ length: 8 }, (_, i) => (
                            <AnimeCardSkeleton key={i} />
                        ))}
                    </div>
                )}

                {view === "error" && (
                    <div className="library-empty">
                        <p>Couldn’t load your list. Please try again.</p>
                        <button
                            type="button"
                            className="library-empty-action"
                            onClick={() => window.location.reload()}
                        >
                            Retry
                        </button>
                    </div>
                )}

                {view === "ready" && visible.length === 0 && (
                    <div className="library-empty">
                        <Bookmark size={40} strokeWidth={1.5} aria-hidden="true" />
                        <h2>
                            {totalTitles === 0
                                ? "Your list is empty"
                                : `No titles in ${STATUS_LABELS[filter as LibraryStatus] ?? "this shelf"}`}
                        </h2>
                        <p>
                            {totalTitles === 0
                                ? "Explore anime and add titles to your list to track what you're watching."
                                : "Titles you sort into this shelf will show up here."}
                        </p>
                        {totalTitles === 0 ? (
                            <Link href="/anime" className="library-empty-action">
                                Browse anime
                            </Link>
                        ) : (
                            <button
                                type="button"
                                className="library-empty-action"
                                onClick={() => selectTab("all")}
                            >
                                View all titles ({totalTitles})
                            </button>
                        )}
                    </div>
                )}

                {view === "ready" && visible.length > 0 && (
                    <div className="library-grid">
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
            </main>
        </>
    );
}
