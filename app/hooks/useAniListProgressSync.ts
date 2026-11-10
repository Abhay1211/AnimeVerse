"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";

import { fetchAniListMediaEntry, syncEpisodeToAniList } from "../lib/anilistAuth";
import { fetchUserProfileData } from "../lib/profileStorage";

export interface UseAniListProgressSyncOptions {
    user: User | null;
    animeId: string;
    episode: number;
    seasonNumber: number;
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
    aniListProgress: number | null;
    checkAutoSync: (currentTime: number, duration: number) => void;
    handleManualSync: () => Promise<void>;
}

export function useAniListProgressSync({
    user,
    animeId,
    episode,
    seasonNumber,
    flushProgress,
    progressWriteChainRef,
}: UseAniListProgressSyncOptions): UseAniListProgressSyncResult {
    const [aniListConnected, setAniListConnected] = useState<boolean | null>(null);
    const [aniListProgress, setAniListProgress] = useState<number | null>(null);
    const [syncLoading, setSyncLoading] = useState(false);
    const [syncNotice, setSyncNotice] = useState<{
        type: "success" | "info" | "error";
        text: string;
    } | null>(null);

    // Track synchronized milestones: `${uid}:${animeId}:${seasonNumber}:${episode}:start` or `:complete`
    const autoSyncMilestonesRef = useRef<Set<string>>(new Set());
    const lastAutoSyncTimestampRef = useRef<number>(0);
    const isSyncingRef = useRef<boolean>(false);

    // Fetch user AniList connection status and current list entry
    useEffect(() => {
        if (!user) return;

        let cancelled = false;
        fetchUserProfileData(user.uid)
            .then(async (doc) => {
                if (cancelled) return;
                const connected = Boolean(doc?.anilist?.username);
                setAniListConnected(connected);

                if (connected && animeId && /^\d+$/.test(animeId)) {
                    try {
                        const entryData = await fetchAniListMediaEntry(animeId);
                        if (!cancelled && entryData?.mediaList) {
                            setAniListProgress(entryData.mediaList.progress ?? 0);
                        }
                    } catch {
                        // ignore non-critical entry check
                    }
                }
            })
            .catch(() => {
                if (!cancelled) setAniListConnected(false);
            });

        return () => {
            cancelled = true;
        };
    }, [animeId, user]);

    const isAniListConnected = Boolean(user && aniListConnected);
    const isAniListConnectedRef = useRef(isAniListConnected);

    useEffect(() => {
        isAniListConnectedRef.current = isAniListConnected;
    }, [isAniListConnected]);

    const performSync = useCallback(
        async (isCompleted: boolean, isAuto: boolean = false): Promise<boolean> => {
            if (!user || !animeId) return false;

            if (!/^\d+$/.test(animeId)) {
                setSyncNotice({
                    type: "error",
                    text: "Cannot sync: Anime ID could not be mapped to a valid AniList entry.",
                });
                return false;
            }

            if (isSyncingRef.current) return false;

            const now = Date.now();
            if (isAuto && now - lastAutoSyncTimestampRef.current < 4000) {
                return false;
            }

            isSyncingRef.current = true;
            if (!isAuto) {
                setSyncLoading(true);
                setSyncNotice(null);
            }

            try {
                // For completed sync, ensure any pending debounced Firestore watch progress is flushed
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

                if (typeof result.progress === "number") {
                    setAniListProgress(result.progress);
                }

                setSyncNotice({
                    type: result.skipped ? "info" : "success",
                    text: result.message,
                });
                return true;
            } catch (err) {
                setSyncNotice({
                    type: "error",
                    text:
                        err instanceof Error
                            ? err.message
                            : "Failed to sync progress to AniList.",
                });
                return false;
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

            // Completion milestone: watched 90% of duration or within 30 seconds of end
            const isCompleteMilestone =
                duration > 0 &&
                (currentTime / duration >= 0.9 || duration - currentTime <= 30) &&
                currentTime >= 30;

            const userKey = user?.uid ?? "anon";
            const startKey = `${userKey}:${animeId}:${seasonNumber}:${episode}:start`;
            const completeKey = `${userKey}:${animeId}:${seasonNumber}:${episode}:complete`;

            if (isCompleteMilestone) {
                if (!autoSyncMilestonesRef.current.has(completeKey)) {
                    performSync(true, true).then((ok) => {
                        if (ok) {
                            autoSyncMilestonesRef.current.add(startKey);
                            autoSyncMilestonesRef.current.add(completeKey);
                        }
                    });
                }
            } else if (isStartMilestone) {
                if (!autoSyncMilestonesRef.current.has(startKey)) {
                    performSync(false, true).then((ok) => {
                        if (ok) {
                            autoSyncMilestonesRef.current.add(startKey);
                        }
                    });
                }
            }
        },
        [animeId, episode, performSync, seasonNumber, user?.uid]
    );

    const handleManualSync = useCallback(async () => {
        if (syncLoading || !user || !animeId) return;
        await performSync(true, false);
    }, [animeId, performSync, syncLoading, user]);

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
        aniListProgress,
        checkAutoSync,
        handleManualSync,
    };
}
