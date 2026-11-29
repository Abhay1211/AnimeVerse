"use client";

import { useCallback, useSyncExternalStore } from "react";

export type AudioPreference = "sub" | "dub";

export const PREF_AUDIO_KEY = "animeverse_pref_audio";
export const PREF_HIGHEST_QUALITY_KEY = "animeverse_pref_highest_quality";
export const PREF_AUTO_SKIP_KEY = "animeverse_pref_auto_skip";
export const PREF_AUTO_SKIP_INTRO_KEY = "animeverse_pref_auto_skip_intro";
export const PREF_AUTO_SKIP_OUTRO_KEY = "animeverse_pref_auto_skip_outro";
export const PREF_AUTO_PLAY_NEXT_KEY = "animeverse_pref_auto_play_next";
export const LEGACY_AUTO_NEXT_KEY = "animeverse:auto-next";

export const DEFAULT_AUTO_SKIP = true;
export const DEFAULT_AUTO_SKIP_INTRO = true;
export const DEFAULT_AUTO_SKIP_OUTRO = true;
export const DEFAULT_AUTO_PLAY_NEXT = true;

const preferenceListeners = new Set<() => void>();

function notifyPreferenceListeners() {
    for (const listener of preferenceListeners) {
        listener();
    }
}

export function subscribePlaybackPreferences(callback: () => void): () => void {
    preferenceListeners.add(callback);
    const handleStorage = (e: StorageEvent) => {
        if (
            e.key === PREF_AUTO_SKIP_KEY ||
            e.key === PREF_AUTO_SKIP_INTRO_KEY ||
            e.key === PREF_AUTO_SKIP_OUTRO_KEY ||
            e.key === PREF_AUTO_PLAY_NEXT_KEY ||
            e.key === LEGACY_AUTO_NEXT_KEY ||
            e.key === PREF_AUDIO_KEY ||
            e.key === PREF_HIGHEST_QUALITY_KEY
        ) {
            callback();
        }
    };
    if (typeof window !== "undefined") {
        window.addEventListener("storage", handleStorage);
    }
    return () => {
        preferenceListeners.delete(callback);
        if (typeof window !== "undefined") {
            window.removeEventListener("storage", handleStorage);
        }
    };
}

/**
 * Get preferred audio track ("sub" | "dub"). Defaults to "sub".
 */
export function getAudioPreference(): AudioPreference {
    if (typeof window === "undefined") return "sub";
    try {
        const stored = localStorage.getItem(PREF_AUDIO_KEY);
        return stored === "sub" || stored === "dub" ? stored : "sub";
    } catch {
        return "sub";
    }
}

/**
 * Save preferred audio track.
 */
export function setAudioPreference(pref: AudioPreference): void {
    if (typeof window === "undefined") return;
    try {
        localStorage.setItem(PREF_AUDIO_KEY, pref);
    } catch {
        // ignore
    }
}

/**
 * Get preferred video quality behavior. Defaults to true (Auto Highest Quality).
 */
export function getHighestQualityPreference(): boolean {
    if (typeof window === "undefined") return true;
    try {
        const stored = localStorage.getItem(PREF_HIGHEST_QUALITY_KEY);
        // Default to true if not set
        if (stored === null) return true;
        return stored === "true";
    } catch {
        return true;
    }
}

/**
 * Save highest quality preference.
 */
export function setHighestQualityPreference(enabled: boolean): void {
    if (typeof window === "undefined") return;
    try {
        localStorage.setItem(PREF_HIGHEST_QUALITY_KEY, enabled ? "true" : "false");
    } catch {
        // ignore
    }
}

/**
 * Get preferred auto skip behavior (unified Intro & Outro).
 * Deterministic migration:
 * 1. If PREF_AUTO_SKIP_KEY is set, respect it.
 * 2. If not set, check existing PREF_AUTO_SKIP_INTRO_KEY and PREF_AUTO_SKIP_OUTRO_KEY:
 *    - If either intro or outro was explicitly set to "false", migrate to false to honor user choice.
 *    - If both were "true" (or not set), default to DEFAULT_AUTO_SKIP (true).
 */
export function getAutoSkipPreference(): boolean {
    if (typeof window === "undefined") return DEFAULT_AUTO_SKIP;
    try {
        const stored = localStorage.getItem(PREF_AUTO_SKIP_KEY);
        if (stored !== null) return stored === "true";

        // Migration from separate intro/outro preferences
        const storedIntro = localStorage.getItem(PREF_AUTO_SKIP_INTRO_KEY);
        const storedOutro = localStorage.getItem(PREF_AUTO_SKIP_OUTRO_KEY);
        if (storedIntro === "false" || storedOutro === "false") {
            return false;
        }
        if (storedIntro === "true" || storedOutro === "true") {
            return true;
        }

        return DEFAULT_AUTO_SKIP;
    } catch {
        return DEFAULT_AUTO_SKIP;
    }
}

/**
 * Save unified auto skip preference (updates master key and keeps intro/outro in sync).
 */
export function setAutoSkipPreference(enabled: boolean): void {
    if (typeof window === "undefined") return;
    try {
        const strVal = enabled ? "true" : "false";
        localStorage.setItem(PREF_AUTO_SKIP_KEY, strVal);
        localStorage.setItem(PREF_AUTO_SKIP_INTRO_KEY, strVal);
        localStorage.setItem(PREF_AUTO_SKIP_OUTRO_KEY, strVal);
        notifyPreferenceListeners();
    } catch {
        // ignore
    }
}

/**
 * Get preferred auto skip intro behavior. Synchronized with master auto skip.
 */
export function getAutoSkipIntroPreference(): boolean {
    return getAutoSkipPreference();
}

/**
 * Save auto skip intro preference. Synchronized with master auto skip.
 */
export function setAutoSkipIntroPreference(enabled: boolean): void {
    setAutoSkipPreference(enabled);
}

/**
 * Get preferred auto skip outro behavior. Synchronized with master auto skip.
 */
export function getAutoSkipOutroPreference(): boolean {
    return getAutoSkipPreference();
}

/**
 * Save auto skip outro preference. Synchronized with master auto skip.
 */
export function setAutoSkipOutroPreference(enabled: boolean): void {
    setAutoSkipPreference(enabled);
}

/**
 * Get preferred auto play next episode behavior. Defaults to true.
 */
export function getAutoPlayNextPreference(): boolean {
    if (typeof window === "undefined") return DEFAULT_AUTO_PLAY_NEXT;
    try {
        const stored = localStorage.getItem(PREF_AUTO_PLAY_NEXT_KEY);
        if (stored !== null) return stored === "true";
        const legacy = localStorage.getItem(LEGACY_AUTO_NEXT_KEY);
        if (legacy !== null) return legacy === "1";
        return DEFAULT_AUTO_PLAY_NEXT;
    } catch {
        return DEFAULT_AUTO_PLAY_NEXT;
    }
}

/**
 * Save auto play next episode preference.
 */
export function setAutoPlayNextPreference(enabled: boolean): void {
    if (typeof window === "undefined") return;
    try {
        localStorage.setItem(PREF_AUTO_PLAY_NEXT_KEY, enabled ? "true" : "false");
        localStorage.setItem(LEGACY_AUTO_NEXT_KEY, enabled ? "1" : "0");
        notifyPreferenceListeners();
    } catch {
        // ignore
    }
}

/**
 * React hook for unified auto-skip (Intro & Outro) preference using useSyncExternalStore.
 * Safe against SSR hydration mismatch and synchronizes across tabs in real-time.
 */
export function useAutoSkip(): [boolean, (enabled: boolean) => void] {
    const value = useSyncExternalStore(
        subscribePlaybackPreferences,
        getAutoSkipPreference,
        () => DEFAULT_AUTO_SKIP
    );
    const set = useCallback((enabled: boolean) => {
        setAutoSkipPreference(enabled);
    }, []);
    return [value, set];
}

/**
 * React hook for auto-skip intro preference. Synchronized with unified auto-skip.
 */
export function useAutoSkipIntro(): [boolean, (enabled: boolean) => void] {
    return useAutoSkip();
}

/**
 * React hook for auto-skip outro preference. Synchronized with unified auto-skip.
 */
export function useAutoSkipOutro(): [boolean, (enabled: boolean) => void] {
    return useAutoSkip();
}

/**
 * React hook for auto-play next episode preference using useSyncExternalStore.
 * Safe against SSR hydration mismatch and synchronizes across tabs in real-time.
 */
export function useAutoPlayNext(): [boolean, (enabled: boolean) => void] {
    const value = useSyncExternalStore(
        subscribePlaybackPreferences,
        getAutoPlayNextPreference,
        () => DEFAULT_AUTO_PLAY_NEXT
    );
    const set = useCallback((enabled: boolean) => {
        setAutoPlayNextPreference(enabled);
    }, []);
    return [value, set];
}

const emptySubscribe = () => () => {};

/**
 * Returns false during server render and true immediately upon client hydration.
 * Allows components to defer side-effects until client hydration is confirmed.
 */
export function useIsHydrated(): boolean {
    return useSyncExternalStore(
        emptySubscribe,
        () => true,
        () => false
    );
}

