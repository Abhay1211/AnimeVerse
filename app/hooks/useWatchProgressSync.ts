"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "firebase/auth";

import { recordRecentlyViewed } from "../lib/recentlyViewed";
import {
    getWatchProgress,
    recordWatchProgress,
    type WatchProgressInput,
} from "../lib/watchProgress";

export type ProgressSnapshot = WatchProgressInput & { uid: string };

export interface UseWatchProgressSyncOptions {
    user: User | null;
    animeId: string;
    title?: string;
    poster?: string | null;
    season: number;
    episode: number;
    authLoading: boolean;
}

export interface UseWatchProgressSyncResult {
    resumeTime: number | null;
    queueProgress: (currentTime: number, duration: number) => void;
    saveProgressNow: (currentTime: number, duration: number) => void;
    flushProgress: () => void;
    latestProgressRef: React.MutableRefObject<ProgressSnapshot | null>;
    progressWriteChainRef: React.MutableRefObject<Promise<void>>;
}

export function useWatchProgressSync({
    user,
    animeId,
    title,
    poster,
    season,
    episode,
    authLoading,
}: UseWatchProgressSyncOptions): UseWatchProgressSyncResult {
    const progressIdentity = `${animeId}:${season}:${episode}`;
    const resumeIdentity = `${user?.uid ?? "signed-out"}:${progressIdentity}`;

    const [resumeState, setResumeState] = useState<{
        key: string;
        position: number | null;
    }>({ key: "", position: null });

    const latestProgressRef = useRef<ProgressSnapshot | null>(null);
    const progressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const progressWriteChainRef = useRef<Promise<void>>(Promise.resolve());

    if (resumeState.key !== resumeIdentity) {
        setResumeState({ key: resumeIdentity, position: null });
    }

    const progressContext = useMemo(
        () =>
            user && animeId && title && Number.isInteger(episode) && episode > 0
                ? {
                      uid: user.uid,
                      animeId,
                      title,
                      poster: poster ?? "",
                      season,
                      episode,
                  }
                : null,
        [animeId, episode, poster, season, title, user]
    );

    const enqueueProgressWrite = useCallback((snapshot: ProgressSnapshot) => {
        progressWriteChainRef.current = progressWriteChainRef.current
            .catch(() => undefined)
            .then(() =>
                recordWatchProgress(snapshot.uid, {
                    animeId: snapshot.animeId,
                    title: snapshot.title,
                    poster: snapshot.poster,
                    season: snapshot.season,
                    episode: snapshot.episode,
                    currentTime: snapshot.currentTime,
                    duration: snapshot.duration,
                })
            );
    }, []);

    const flushProgress = useCallback(() => {
        if (progressTimerRef.current) {
            clearTimeout(progressTimerRef.current);
            progressTimerRef.current = null;
        }

        const snapshot = latestProgressRef.current;
        if (snapshot) {
            latestProgressRef.current = null;
            enqueueProgressWrite(snapshot);
        }
    }, [enqueueProgressWrite]);

    const queueProgress = useCallback(
        (currentTime: number, duration: number) => {
            const context = progressContext;
            if (
                !context ||
                !Number.isFinite(currentTime) ||
                currentTime < 0 ||
                !Number.isFinite(duration) ||
                duration <= 0
            ) {
                return;
            }

            latestProgressRef.current = {
                ...context,
                currentTime,
                duration,
            };

            if (!progressTimerRef.current) {
                progressTimerRef.current = setTimeout(() => {
                    progressTimerRef.current = null;
                    flushProgress();
                }, 5_000);
            }
        },
        [flushProgress, progressContext]
    );

    const saveProgressNow = useCallback(
        (currentTime: number, duration: number) => {
            queueProgress(currentTime, duration);
            flushProgress();
        },
        [flushProgress, queueProgress]
    );

    // Fetch saved progress for resume seeking and record recently viewed
    useEffect(() => {
        if (
            authLoading ||
            !user ||
            !animeId ||
            !title ||
            !Number.isInteger(episode) ||
            episode < 1
        ) {
            return;
        }

        let cancelled = false;

        // Record anime in Recently Viewed
        recordRecentlyViewed({
            animeId,
            title,
            poster: poster ?? "",
        });

        getWatchProgress(user.uid, animeId)
            .then((progress) => {
                if (cancelled) return;

                const sameEpisode =
                    progress?.season === season &&
                    progress.episode === episode;
                const savedPosition = progress?.currentTime;
                const savedDuration = progress?.duration;
                const validPosition =
                    sameEpisode &&
                    !progress?.completed &&
                    savedPosition !== null &&
                    savedPosition !== undefined &&
                    Number.isFinite(savedPosition) &&
                    savedPosition >= 0 &&
                    (!savedDuration ||
                        (savedPosition < savedDuration &&
                            savedDuration - savedPosition > 15));

                setResumeState({
                    key: resumeIdentity,
                    position: validPosition ? savedPosition : null,
                });
            })
            .catch(() => {
                if (!cancelled) {
                    setResumeState({ key: resumeIdentity, position: null });
                }
            });

        return () => {
            cancelled = true;
        };
    }, [animeId, authLoading, episode, poster, resumeIdentity, season, title, user]);

    // Flush progress on unmount or identity change
    useEffect(() => {
        return () => flushProgress();
    }, [flushProgress, progressIdentity, user?.uid]);

    // Flush progress on pagehide (tab close / navigation)
    useEffect(() => {
        const handlePageHide = () => flushProgress();
        window.addEventListener("pagehide", handlePageHide);
        return () => window.removeEventListener("pagehide", handlePageHide);
    }, [flushProgress]);

    const resumeTime =
        resumeState.key === resumeIdentity ? resumeState.position : null;

    return {
        resumeTime,
        queueProgress,
        saveProgressNow,
        flushProgress,
        latestProgressRef,
        progressWriteChainRef,
    };
}
