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
    isAnimeSaved,
    saveAnime,
    unsaveAnime,
} from "../lib/saved";
import { getWatchProgress } from "../lib/watchProgress";

export interface UseAnimeInteractionsOptions {
    anime: Anime | null;
    user: User | null;
    authLoading: boolean;
    onNotify: (message: string) => void;
}

export interface UseAnimeInteractionsResult {
    saved: boolean;
    savedLoading: boolean;
    savedPending: boolean;
    toggleSaved: () => Promise<void>;
    favorite: boolean;
    favoriteLoading: boolean;
    favoritePending: boolean;
    toggleFavorite: () => Promise<void>;
    continueEpisode: number | null;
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
        value: boolean;
    }>({ key: null, value: false });
    const [savedPending, setSavedPending] = useState(false);

    const [favoriteState, setFavoriteState] = useState<{
        key: string | null;
        value: boolean;
    }>({ key: null, value: false });
    const [favoritePending, setFavoritePending] = useState(false);

    const [watchProgressState, setWatchProgressState] = useState<{
        key: string | null;
        episode: number | null;
    }>({ key: null, episode: null });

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

        isAnimeSaved(user.uid, anime.id)
            .then((value) => {
                if (!cancelled) setSavedState({ key, value });
            })
            .catch((error) => {
                if (!cancelled && process.env.NODE_ENV !== "production") {
                    console.error("Failed to check saved anime:", error);
                }
                if (!cancelled) setSavedState({ key, value: false });
            });

        return () => {
            cancelled = true;
        };
    }, [anime, authLoading, user]);

    const savedKey = user && anime ? `${user.uid}:${anime.id}` : null;
    const savedLoading =
        authLoading || (savedKey !== null && savedState.key !== savedKey);
    const saved =
        savedKey !== null && savedState.key === savedKey && savedState.value;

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
                        episode: progress?.episode ?? null,
                    });
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setWatchProgressState({ key, episode: null });
                }
            });

        return () => {
            cancelled = true;
        };
    }, [anime, authLoading, user]);

    const watchProgressKey = user && anime ? `${user.uid}:${anime.id}` : null;
    const continueEpisode =
        watchProgressKey !== null && watchProgressState.key === watchProgressKey
            ? watchProgressState.episode
            : null;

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
            onNotify("Couldn\u2019t update Favorites");
        } finally {
            setFavoritePending(false);
        }
    };

    const toggleSaved = async () => {
        if (savedPending || savedLoading || authLoading || !anime) return;

        if (!user) {
            router.push("/auth");
            return;
        }

        setSavedPending(true);
        const wasSaved = saved;

        try {
            if (wasSaved) {
                await unsaveAnime(user.uid, anime.id);
                setSavedState({ key: savedKey, value: false });
                onNotify("Removed from Saved");
            } else {
                await saveAnime(user.uid, {
                    animeId: anime.id,
                    title: anime.title,
                    poster: anime.poster,
                });
                setSavedState({ key: savedKey, value: true });
                onNotify("Added to Saved");
            }
        } catch (error) {
            if (process.env.NODE_ENV !== "production") {
                console.error("Failed to update saved anime:", error);
            }
            onNotify("Couldn\u2019t update Saved");
        } finally {
            setSavedPending(false);
        }
    };

    return {
        saved,
        savedLoading,
        savedPending,
        toggleSaved,
        favorite,
        favoriteLoading,
        favoritePending,
        toggleFavorite,
        continueEpisode,
    };
}
