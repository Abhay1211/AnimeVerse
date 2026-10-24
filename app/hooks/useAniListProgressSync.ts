"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";

import { syncEpisodeToAniList } from "../lib/anilistAuth";
import { fetchUserProfileData } from "../lib/profileStorage";
import type { ProgressSnapshot } from "./useWatchProgressSync";

export interface UseAniListProgressSyncOptions {
    user: User | null;
    animeId: string;
    episode: number;
    seasonNumber: number;
    latestProgressRef: React.MutableRefObject<ProgressSnapshot | null>;
    flushProgress: () => void;
    progressWriteChainRef: React.MutableRefObject<Promise<void>>;
}

export interface UseAniListProgressSyncResult {
    isAniListConnected: boolean;
    syncLoading: boolean;
    syncNotice: {
        type: "success" | "info" | "error";
        text: string;
    } | null;
    checkAutoSync: (currentTime: number, duration: number) => void;
    handleManualSync: () => Promise<void>;
}

export function useAniListProgressSync({
    user,
    animeId,
    episode,
    seasonNumber,
    latestProgressRef,
    flushProgress,
    progressWriteChainRef,
}: UseAniListProgressSyncOptions): UseAniListProgressSyncResult {
    const [aniListConnected, setAniListConnected] = useState<boolean | null>(null);
    const [syncLoading, setSyncLoading] = useState(false);
    const [syncNotice, setSyncNotice] = useState<{
        type: "success" | "info" | "error";
        text: string;
    } | null>(null);

    // Track synchronized milestones: `${uid}:${animeId}:${seasonNumber}:${episode}:start` or `:complete`
    const autoSyncMilestonesRef = useRef<Set<string>>(new Set());
    const lastAutoSyncTimestampRef = useRef<number>(0);
    const isSyncingRef = useRef<boolean>(false);

    // Fetch user AniList connection status
    useEffect(() => {
        if (!user) return;

        let cancelled = false;
        fetchUserProfileData(user.uid)
            .then((doc) => {
                if (!cancelled) {
                    setAniListConnected(Boolean(doc?.anilist?.username));
                }
            })
            .catch(() => {
                if (!cancelled) setAniListConnected(false);
            });

        return () => {
            cancelled = true;
        };
    }, [user]);

    const isAniListConnected = Boolean(user && aniListConnected);
    const isAniListConnectedRef = useRef(isAniListConnected);

    useEffect(() => {
        isAniListConnectedRef.current = isAniListConnected;
    }, [isAniListConnected]);

    const performSync = useCallback(
        async (isCompleted: boolean, isAuto: boolean = false) => {
            if (!user || !animeId) return;

            if (!/^\d+$/.test(animeId)) {
                setSyncNotice({
                    type: "error",
                    text: "Cannot sync: Anime ID could not be mapped to a valid AniList entry.",
                });
                return;
            }

            if (isSyncingRef.current) return;

            const now = Date.now();
            if (isAuto && now - lastAutoSyncTimestampRef.current < 4000) {
                return;
            }

            isSyncingRef.current = true;
            if (!isAuto) {
                setSyncLoading(true);
                setSyncNotice(null);
            }

            try {
                // For completed sync, ensure any pending debounced Firestore watch progress is flushed
                // and committed so SEC-01 server verification finds the completed document in Firestore
                if (isCompleted) {
                    flushProgress();
                    if (progressWriteChainRef.current) {
                        await progressWriteChainRef.current.catch(() => undefined);
                    }
                }

                lastAutoSyncTimestampRef.current = Date.now();

                const result = await syncEpisodeToAniList(
                    animeId,
                    episode,
                    isCompleted
                );

                setSyncNotice({
                    type: result.skipped ? "info" : "success",
                    text: result.message,
                });
            } catch (err) {
                setSyncNotice({
                    type: "error",
                    text:
                        err instanceof Error
                            ? err.message
                            : "Failed to sync progress to AniList.",
                });
            } finally {
                isSyncingRef.current = false;
                if (!isAuto) {
                    setSyncLoading(false);
                }
            }
        },
        [animeId, episode, flushProgress, progressWriteChainRef, user]
    );

    const checkAutoSync = useCallback(
        (currentTime: number, duration: number) => {
            if (!isAniListConnectedRef.current || !animeId) return;

            // Sensible threshold for genuine watching:
            // Either user has watched >= 60 seconds, or >= 10% of duration (with minimum 15 seconds)
            const isStartMilestone =
                currentTime >= 60 ||
                (duration > 0 && currentTime >= duration * 0.1 && currentTime >= 15);

            // Near completion: within 30 seconds of video end
            const isCompleteMilestone =
                duration > 0 && duration - currentTime <= 30 && currentTime >= 30;

            const userKey = user?.uid ?? "anon";
            const startKey = `${userKey}:${animeId}:${seasonNumber}:${episode}:start`;
            const completeKey = `${userKey}:${animeId}:${seasonNumber}:${episode}:complete`;

            if (isCompleteMilestone) {
                if (!autoSyncMilestonesRef.current.has(completeKey)) {
                    autoSyncMilestonesRef.current.add(startKey);
                    autoSyncMilestonesRef.current.add(completeKey);
                    performSync(true, true);
                }
            } else if (isStartMilestone) {
                if (!autoSyncMilestonesRef.current.has(startKey)) {
                    autoSyncMilestonesRef.current.add(startKey);
                    performSync(false, true);
                }
            }
        },
        [animeId, episode, performSync, seasonNumber, user?.uid]
    );

    const handleManualSync = useCallback(async () => {
        if (syncLoading || !user || !animeId) return;

        const currentPosition = latestProgressRef.current?.currentTime ?? 0;
        const currentDuration = latestProgressRef.current?.duration ?? 0;
        const isCompleted =
            latestProgressRef.current?.completed === true ||
            (currentDuration > 0 && currentDuration - currentPosition <= 30);

        await performSync(isCompleted, false);
    }, [animeId, latestProgressRef, performSync, syncLoading, user]);

    // Auto-dismiss sync notice after 5 seconds
    useEffect(() => {
        if (!syncNotice) return;
        const timer = setTimeout(() => setSyncNotice(null), 5000);
        return () => clearTimeout(timer);
    }, [syncNotice]);

    return {
        isAniListConnected,
        syncLoading,
        syncNotice,
        checkAutoSync,
        handleManualSync,
    };
}
