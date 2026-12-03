"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import type { VideoSource } from "../lib/providers/types";

export type AudioType = "sub" | "dub";

export interface WatchProvider {
    id: string;
    name: string;
}

export interface WatchResponse {
    animeId: string;
    episode: number;
    type: AudioType;
    selectedProvider?: WatchProvider;
    providers?: WatchProvider[];
    sources: VideoSource[];
    error?: string;
}

export const AUDIO_TYPES: AudioType[] = ["sub", "dub"];

export interface UseWatchSourcesOptions {
    animeId: string;
    episode: number;
    type: AudioType;
    provider: string | null;
    idMal?: number | null;
}

export interface UseWatchSourcesResult {
    source: VideoSource | null;
    providerList: WatchProvider[];
    loading: boolean;
    error: string | null;
    notice: string | null;
    paramsValid: boolean;
    providerSessionKey: string;
    handleProviderFailure: (failedProviderId: string, orderedIds: string[]) => void;
}

export function useWatchSources({
    animeId,
    episode,
    type,
    provider,
    idMal,
}: UseWatchSourcesOptions): UseWatchSourcesResult {
    const router = useRouter();

    const [source, setSource] = useState<VideoSource | null>(null);
    const [providerList, setProviderList] = useState<WatchProvider[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const requestIdRef = useRef(0);

    const paramsValid =
        Boolean(animeId) &&
        Number.isInteger(episode) &&
        episode > 0 &&
        AUDIO_TYPES.includes(type);

    const displayError = paramsValid ? error : "Invalid episode information";
    const displayLoading = paramsValid ? loading : false;

    // --- Automatic provider failover ----------------------------------------
    const providerSessionKey = `${animeId}:${episode}:${type}`;
    const [trackedProviderSession, setTrackedProviderSession] =
        useState(providerSessionKey);
    const [attemptedProviders, setAttemptedProviders] = useState<Set<string>>(
        new Set()
    );

    if (trackedProviderSession !== providerSessionKey) {
        setTrackedProviderSession(providerSessionKey);
        setAttemptedProviders(new Set());
    }

    const handleProviderFailure = useCallback(
        (failedProviderId: string, orderedIds: string[]) => {
            const updatedAttempted = new Set(attemptedProviders);
            updatedAttempted.add(failedProviderId);
            setAttemptedProviders(updatedAttempted);

            const nextProviderId = orderedIds.find(
                (id) => !updatedAttempted.has(id)
            );

            if (nextProviderId) {
                const query = new URLSearchParams();
                query.set("episode", String(episode));
                query.set("type", type);
                query.set("provider", nextProviderId);
                router.replace(
                    `/anime/${animeId}/watch?${query.toString()}`
                );
                return;
            }

            // If dub failed on all providers, fall back gracefully to sub once with notice
            if (type === "dub") {
                setNotice("English dub is unavailable for this episode. Switched to English subtitles.");
                const query = new URLSearchParams();
                query.set("episode", String(episode));
                query.set("type", "sub");
                const fallbackProvider = orderedIds[0] || "megaplay";
                query.set("provider", fallbackProvider);
                router.replace(
                    `/anime/${animeId}/watch?${query.toString()}`
                );
                return;
            }

            setError(
                `No ${type.toUpperCase()} source available for this episode — every provider was tried.`
            );
        },
        [animeId, episode, type, router, attemptedProviders]
    );

    useEffect(() => {
        if (!provider && animeId && paramsValid) {
            router.replace(
                `/anime/${animeId}/watch?episode=${episode}&type=${type}&provider=megaplay`
            );
        }
    }, [provider, animeId, episode, type, paramsValid, router]);

    useEffect(() => {
        if (!provider) {
            return;
        }

        const providerId = provider;
        const controller = new AbortController();
        const myRequestId = ++requestIdRef.current;
        let timedOut = false;
        const timeoutId = window.setTimeout(() => {
            timedOut = true;
            controller.abort();
        }, 12000);

        async function loadSource() {
            setLoading(true);
            setError(null);
            setSource(null);

            let data: WatchResponse | undefined;

            try {
                const providerQuery = `&provider=${encodeURIComponent(providerId)}`;
                const idMalQuery = idMal ? `&idMal=${idMal}` : "";

                const response = await fetch(
                    `/api/anime/watch?id=${encodeURIComponent(
                        animeId
                    )}&episode=${episode}&type=${type}${providerQuery}${idMalQuery}`,
                    { signal: controller.signal }
                );

                data = await response.json();

                if (myRequestId !== requestIdRef.current) return;

                if (!controller.signal.aborted && data?.providers) {
                    setProviderList(data.providers);

                    const isKnownProvider = data.providers.some(
                        (p) => p.id === providerId
                    );
                    if (!isKnownProvider && data.selectedProvider) {
                        const query = new URLSearchParams();
                        query.set("episode", String(episode));
                        query.set("type", type);
                        query.set("provider", data.selectedProvider.id);
                        router.replace(
                            `/anime/${animeId}/watch?${query.toString()}`
                        );
                        return;
                    }
                }

                if (!response.ok) {
                    throw new Error(
                        data?.error || "Failed to load episode"
                    );
                }

                const firstSource = data?.sources?.[0];

                if (!firstSource) {
                    throw new Error(
                        `No ${type.toUpperCase()} source available for this episode`
                    );
                }

                if (!controller.signal.aborted && myRequestId === requestIdRef.current) {
                    setSource(firstSource);
                }
            } catch (err) {
                const isCallerAbort = controller.signal.aborted && !timedOut;
                if (!isCallerAbort && myRequestId === requestIdRef.current) {
                    if (process.env.NODE_ENV !== "production") {
                        console.warn(
                            `Provider "${providerId}" failed to resolve a source: ${
                                err instanceof Error ? err.message : String(err)
                            }`
                        );
                    }

                    const rawIds = (data?.providers ?? providerList).map(
                        (entry) => entry.id
                    );
                    const orderedIds =
                        rawIds.length > 0 ? rawIds : ["megaplay", "vidrift"];

                    handleProviderFailure(providerId, orderedIds);
                }
            } finally {
                window.clearTimeout(timeoutId);
                if (
                    (!controller.signal.aborted || timedOut) &&
                    myRequestId === requestIdRef.current
                ) {
                    setLoading(false);
                }
            }
        }

        if (paramsValid) {
            loadSource();
        } else {
            window.clearTimeout(timeoutId);
        }

        return () => {
            window.clearTimeout(timeoutId);
            controller.abort();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [animeId, episode, type, provider, paramsValid]);

    return {
        source,
        providerList,
        loading: displayLoading,
        error: displayError,
        notice,
        paramsValid,
        providerSessionKey,
        handleProviderFailure,
    };
}
