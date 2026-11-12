"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "firebase/auth";

import type { Anime } from "../data/anime";
import {
    addFavorite,
    isAnimeFavorited,
    removeFavorite,
} from "../lib/favorites";
import { recordRecentlyViewed } from "../lib/recentlyViewed";
import {
    getSavedAnime,
    setLibraryStatus,
    unsaveAnime,
    type LibraryStatus,
} from "../lib/saved";
import { STATUS_LABELS } from "../lib/library";
import { getWatchProgress, type WatchProgressItem } from "../lib/watchProgress";

export interface UseAnimeInteractionsOptions {
    anime: Anime | null;
    user: User | null;
    authLoading: boolean;
    onNotify: (message: string) => void;
}

export interface UseAnimeInteractionsResult {
    saved: boolean;
    savedStatus: LibraryStatus | null;
    savedLoading: boolean;
    savedPending: boolean;
    toggleSaved: () => Promise<void>;
    setSavedStatus: (status: LibraryStatus) => Promise<void>;
    removeSaved: () => Promise<void>;
    favorite: boolean;
    favoriteLoading: boolean;
    favoritePending: boolean;
    toggleFavorite: () => Promise<void>;
    continueEpisode: number | null;
    watchProgress: WatchProgressItem | null;
}

export function useAnimeInteractions({
    anime,
    user,
    authLoading,
    onNotify,
}: UseAnimeInteractionsOptions): UseAnimeInteractionsResult {
    const router = useRouter();

    const [savedState, setSavedState] = useState<{
        key: string | null;
        saved: boolean;
        status: LibraryStatus | null;
    }>({ key: null, saved: false, status: null });
    const [savedPending, setSavedPending] = useState(false);

    const [favoriteState, setFavoriteState] = useState<{
        key: string | null;
        value: boolean;
    }>({ key: null, value: false });
    const [favoritePending, setFavoritePending] = useState(false);

    const [watchProgressState, setWatchProgressState] = useState<{
        key: string | null;
        item: WatchProgressItem | null;
    }>({ key: null, item: null });

    // Record this anime in the signed-in user's "Recently Viewed" list once its
    // detail data is available. Fire-and-forget with ref deduplication for React Strict Mode.
    const recordedIdRef = useRef<string | null>(null);
    useEffect(() => {
        if (!anime || recordedIdRef.current === anime.id) return;
        recordedIdRef.current = anime.id;

        void recordRecentlyViewed({
            animeId: anime.id,
            title: anime.title,
            poster: anime.poster,
        });
    }, [anime]);

    // Check saved status
    useEffect(() => {
        if (authLoading || !user || !anime) return;

        let cancelled = false;
        const key = `${user.uid}:${anime.id}`;

        getSavedAnime(user.uid, anime.id)
            .then(({ exists, status }) => {
                if (!cancelled) {
                    setSavedState({ key, saved: exists, status });
                }
            })
            .catch((error) => {
                if (!cancelled && process.env.NODE_ENV !== "production") {
                    console.error("Failed to check saved anime:", error);
                }
                if (!cancelled) setSavedState({ key, saved: false, status: null });
            });

        return () => {
            cancelled = true;
        };
    }, [anime, authLoading, user]);

    const savedKey = user && anime ? `${user.uid}:${anime.id}` : null;
    const savedLoading =
        authLoading || (savedKey !== null && savedState.key !== savedKey);
    const saved =
        savedKey !== null && savedState.key === savedKey && savedState.saved;
    const savedStatus =
        savedKey !== null && savedState.key === savedKey ? savedState.status : null;

    // Check watch progress for continue-watching button
    useEffect(() => {
        if (authLoading || !anime || !user) return;

        let cancelled = false;
        const key = `${user.uid}:${anime.id}`;

        getWatchProgress(user.uid, anime.id)
            .then((progress) => {
                if (!cancelled) {
                    setWatchProgressState({
                        key,
                        item: progress,
                    });
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setWatchProgressState({ key, item: null });
                }
            });

        return () => {
            cancelled = true;
        };
    }, [anime, authLoading, user]);

    const watchProgressKey = user && anime ? `${user.uid}:${anime.id}` : null;
    const watchProgress =
        watchProgressKey !== null && watchProgressState.key === watchProgressKey
            ? watchProgressState.item
            : null;
    const continueEpisode = watchProgress?.episode ?? null;

    // Check favorite status
    useEffect(() => {
        if (authLoading || !user || !anime) return;

        let cancelled = false;
        const key = `${user.uid}:${anime.id}`;

        isAnimeFavorited(user.uid, anime.id)
            .then((value) => {
                if (!cancelled) setFavoriteState({ key, value });
            })
            .catch((error) => {
                if (!cancelled && process.env.NODE_ENV !== "production") {
                    console.error("Failed to check favorite anime:", error);
                }
                if (!cancelled) setFavoriteState({ key, value: false });
            });

        return () => {
            cancelled = true;
        };
    }, [anime, authLoading, user]);

    const favoriteKey = user && anime ? `${user.uid}:${anime.id}` : null;
    const favoriteLoading =
        authLoading ||
        (favoriteKey !== null && favoriteState.key !== favoriteKey);
    const favorite =
        favoriteKey !== null &&
        favoriteState.key === favoriteKey &&
        favoriteState.value;

    const toggleFavorite = async () => {
        if (favoritePending || favoriteLoading || authLoading || !anime) {
            return;
        }

        if (!user) {
            router.push("/auth");
            return;
        }

        setFavoritePending(true);
        const wasFavorite = favorite;

        try {
            if (wasFavorite) {
                await removeFavorite(user.uid, anime.id);
                setFavoriteState({ key: favoriteKey, value: false });
                onNotify("Removed from Favorites");
            } else {
                await addFavorite(user.uid, {
                    animeId: anime.id,
                    title: anime.title,
                    poster: anime.poster,
                });
                setFavoriteState({ key: favoriteKey, value: true });
                onNotify("Added to Favorites");
            }
        } catch (error) {
            if (process.env.NODE_ENV !== "production") {
                console.error("Failed to update favorite anime:", error);
            }
            onNotify("Couldn’t update Favorites");
        } finally {
            setFavoritePending(false);
        }
    };

    const setSavedStatus = async (status: LibraryStatus) => {
        if (savedPending || authLoading || !anime) return;

        if (!user) {
            router.push("/auth");
            return;
        }

        setSavedPending(true);
        const prevSaved = saved;
        const prevStatus = savedStatus;

        // Optimistic update
        setSavedState({ key: savedKey, saved: true, status });

        try {
            await setLibraryStatus(
                user.uid,
                {
                    animeId: anime.id,
                    title: anime.title,
                    poster: anime.poster,
                },
                status
            );
            onNotify(`Set to "${STATUS_LABELS[status]}"`);
        } catch (error) {
            if (process.env.NODE_ENV !== "production") {
                console.error("Failed to update list status:", error);
            }
            setSavedState({ key: savedKey, saved: prevSaved, status: prevStatus });
            onNotify("Couldn’t update list status");
        } finally {
            setSavedPending(false);
        }
    };

    const removeSaved = async () => {
        if (savedPending || authLoading || !anime) return;

        if (!user) {
            router.push("/auth");
            return;
        }

        setSavedPending(true);
        const prevSaved = saved;
        const prevStatus = savedStatus;

        // Optimistic update
        setSavedState({ key: savedKey, saved: false, status: null });

        try {
            await unsaveAnime(user.uid, anime.id);
            onNotify("Removed from My List");
        } catch (error) {
            if (process.env.NODE_ENV !== "production") {
                console.error("Failed to remove anime from list:", error);
            }
            setSavedState({ key: savedKey, saved: prevSaved, status: prevStatus });
            onNotify("Couldn’t remove from My List");
        } finally {
            setSavedPending(false);
        }
    };

    const toggleSaved = async () => {
        if (saved) {
            await removeSaved();
        } else {
            await setSavedStatus("plan");
        }
    };

    return {
        saved,
        savedStatus,
        savedLoading,
        savedPending,
        toggleSaved,
        setSavedStatus,
        removeSaved,
        favorite,
        favoriteLoading,
        favoritePending,
        toggleFavorite,
        continueEpisode,
        watchProgress,
    };
}
