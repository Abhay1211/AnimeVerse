"use client";

export type AudioPreference = "sub" | "dub";

export const PREF_AUDIO_KEY = "animeverse_pref_audio";
export const PREF_HIGHEST_QUALITY_KEY = "animeverse_pref_highest_quality";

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

