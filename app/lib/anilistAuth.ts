"use client";

import { doc, setDoc } from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb } from "./firebase";

export interface AniListConnectionData {
    id: number;
    username: string;
    avatar?: string;
    siteUrl?: string;
    connectedAt: number;
}

async function safeParseJsonResponse<T = Record<string, unknown>>(
    response: Response,
    fallbackErrorMessage: string = "Request failed"
): Promise<{ ok: boolean; data?: T; error?: string }> {
    let text = "";
    try {
        text = await response.text();
    } catch (readErr) {
        return {
            ok: false,
            error: `${fallbackErrorMessage}: failed to read response body (${readErr instanceof Error ? readErr.message : "network error"})`,
        };
    }

    if (!text || text.trim().length === 0) {
        return {
            ok: false,
            error: `${fallbackErrorMessage}: server returned an empty response (HTTP ${response.status})`,
        };
    }

    try {
        const json = JSON.parse(text);
        return { ok: response.ok, data: json };
    } catch {
        // Response was not JSON (e.g. HTML error page from gateway or serverless crash)
        const preview = text.slice(0, 150).replace(/<[^>]+>/g, " ").trim();
        return {
            ok: false,
            error: `${fallbackErrorMessage}: server responded with non-JSON content (HTTP ${response.status}${preview ? ` - ${preview}` : ""})`,
        };
    }
}
export interface SyncResult {
    success: boolean;
    skipped?: boolean;
    reason?: string;
    progress?: number;
    status?: string;
    message: string;
}

/**
 * Retrieve authorization URL from the server with cryptographic CSRF state.
 */
export async function getAniListAuthUrl(
    redirectUri: string
): Promise<{ configured: boolean; authUrl?: string; message?: string }> {
    try {
        const auth = getFirebaseAuth();
        const user = auth.currentUser;
        if (!user) {
            return {
                configured: false,
                message: "You must be signed in to connect an AniList account.",
            };
        }

        const idToken = await user.getIdToken();
        const response = await fetch(
            `/api/auth/anilist/authorize?redirectUri=${encodeURIComponent(
                redirectUri
            )}`,
            {
                headers: {
                    Authorization: `Bearer ${idToken}`,
                },
            }
        );

        if (!response.ok) {
            const parsed = await safeParseJsonResponse<{ message?: string }>(
                response,
                "Unable to retrieve AniList authorization endpoint"
            );
            return {
                configured: false,
                message:
                    parsed.data?.message ||
                    parsed.error ||
                    "Unable to retrieve AniList authorization endpoint.",
            };
        }
        const parsed = await safeParseJsonResponse<{ configured: boolean; authUrl?: string; message?: string }>(
            response,
            "Unable to parse AniList authorization endpoint"
        );
        return parsed.data || {
            configured: false,
            message: parsed.error || "Unable to retrieve AniList authorization endpoint.",
        };
    } catch {
        return {
            configured: false,
            message: "Unable to check AniList authorization configuration.",
        };
    }
}

/**
 * Exchange OAuth code and state with the server, binding the token to the user.
 */
export async function exchangeAniListCode(
    code: string,
    state: string,
    redirectUri: string
): Promise<AniListConnectionData> {
    const auth = getFirebaseAuth();
    const user = auth.currentUser;
    if (!user) {
        throw new Error("You must be signed in to connect an AniList account.");
    }

    const idToken = await user.getIdToken();
    const response = await fetch("/api/auth/anilist/exchange", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ code, state, redirectUri }),
    });

    const parsed = await safeParseJsonResponse<{
        success?: boolean;
        anilist?: AniListConnectionData;
        message?: string;
        error?: { message?: string } | string;
    }>(response, "Failed to exchange AniList authorization code");

    const data = parsed.data;
    if (!response.ok || !data || !data.success || !data.anilist) {
        const errorMsg =
            data?.message ||
            (typeof data?.error === "object" ? data.error?.message : data?.error) ||
            parsed.error ||
            "Failed to exchange AniList code.";
        throw new Error(errorMsg);
    }

    return data.anilist as AniListConnectionData;
}

/**
 * Synchronize local user doc with AniList metadata if needed.
 */
export async function saveAniListConnection(
    uid: string,
    connection: AniListConnectionData
): Promise<void> {
    const auth = getFirebaseAuth();
    if (auth.currentUser && auth.currentUser.uid !== uid) {
        throw new Error("You can only modify your own account.");
    }

    const db = getFirebaseDb();
    await setDoc(
        doc(db, "users", uid),
        { anilist: connection },
        { merge: true }
    );
}

/**
 * Disconnect AniList by invoking the server unlink endpoint to remove the vaulted token
 * and clear metadata, without modifying watch progress or favorites.
 */
export async function disconnectAniList(uid: string): Promise<void> {
    const auth = getFirebaseAuth();
    if (auth.currentUser && auth.currentUser.uid !== uid) {
        throw new Error("You can only modify your own account.");
    }

    const user = auth.currentUser;
    if (!user) {
        throw new Error("You must be signed in to disconnect AniList.");
    }

    const idToken = await user.getIdToken();
    const response = await fetch("/api/auth/anilist/unlink", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
        },
    });

    const parsed = await safeParseJsonResponse<{
        success?: boolean;
        message?: string;
        error?: { message?: string } | string;
    }>(response, "Failed to unlink AniList account");

    const data = parsed.data;
    if (!response.ok || !data?.success) {
        const errorMsg =
            data?.message ||
            (typeof data?.error === "object" ? data.error?.message : data?.error) ||
            parsed.error ||
            "Failed to unlink AniList account on the server.";
        throw new Error(errorMsg);
    }

    // Client-side cache update to match server state
    const db = getFirebaseDb();
    try {
        await setDoc(doc(db, "users", uid), { anilist: null }, { merge: true });
    } catch {
        // Non-critical if server already updated it
    }
}

export const ANILIST_RESUME_PAUSED_DROPPED_KEY =
    "animeverse_pref_anilist_resume_paused_dropped";

export function getAniListResumePausedDropped(): boolean {
    if (typeof window === "undefined") return false;
    try {
        return localStorage.getItem(ANILIST_RESUME_PAUSED_DROPPED_KEY) === "true";
    } catch {
        return false;
    }
}

export function setAniListResumePausedDropped(enabled: boolean): void {
    if (typeof window === "undefined") return;
    try {
        localStorage.setItem(
            ANILIST_RESUME_PAUSED_DROPPED_KEY,
            enabled ? "true" : "false"
        );
    } catch {
        // ignore
    }
}

/**
 * Synchronize an episode's watch progress to AniList.
 */
export async function syncEpisodeToAniList(
    animeId: string,
    episode: number,
    completed?: boolean,
    resumePausedDropped?: boolean
): Promise<SyncResult> {
    const auth = getFirebaseAuth();
    const user = auth.currentUser;
    if (!user) {
        throw new Error("You must be signed in to sync with AniList.");
    }

    const shouldResume =
        typeof resumePausedDropped === "boolean"
            ? resumePausedDropped
            : getAniListResumePausedDropped();

    const idToken = await user.getIdToken();
    const response = await fetch("/api/anilist/sync", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
            animeId,
            episode,
            completed: completed === true,
            resumePausedDropped: shouldResume,
        }),
    });

    const parsed = await safeParseJsonResponse<SyncResult & {
        error?: { message?: string } | string;
    }>(response, "Failed to sync progress to AniList");

    const data = parsed.data;
    if (!response.ok || !data?.success) {
        const errorMsg =
            data?.message ||
            (typeof data?.error === "object" ? data.error?.message : data?.error) ||
            parsed.error ||
            "Failed to sync progress to AniList.";
        throw new Error(errorMsg);
    }

    return data as SyncResult;
}

export interface LibrarySyncResult {
    success: boolean;
    importedCount: number;
    updatedCount: number;
    skippedCount: number;
    totalEntries: number;
    message: string;
}

/**
 * Synchronize all user's anime list entries from AniList into AnimeVerse.
 */
export async function syncAniListLibrary(): Promise<LibrarySyncResult> {
    const auth = getFirebaseAuth();
    const user = auth.currentUser;
    if (!user) {
        throw new Error("You must be signed in to sync your AniList library.");
    }

    const idToken = await user.getIdToken();
    const response = await fetch("/api/anilist/sync", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ action: "sync_library" }),
    });

    const parsed = await safeParseJsonResponse<LibrarySyncResult & {
        error?: { message?: string } | string;
    }>(response, "Failed to synchronize AniList library");

    const data = parsed.data;
    if (!response.ok || !data?.success) {
        const errorMsg =
            data?.message ||
            (typeof data?.error === "object" ? data.error?.message : data?.error) ||
            parsed.error ||
            "Failed to synchronize AniList library.";
        throw new Error(errorMsg);
    }

    return data as LibrarySyncResult;
}

/**
 * Fetch current AniList media list status and progress for an anime.
 */
export async function fetchAniListMediaEntry(animeId: string): Promise<{
    connected: boolean;
    mediaList?: {
        id: number;
        progress: number | null;
        status: string | null;
        repeat: number | null;
    } | null;
} | null> {
    const auth = getFirebaseAuth();
    const user = auth.currentUser;
    if (!user || !animeId || !/^\d+$/.test(animeId)) return null;

    try {
        const idToken = await user.getIdToken();
        const res = await fetch(
            `/api/anilist/sync?animeId=${encodeURIComponent(animeId)}`,
            {
                headers: { Authorization: `Bearer ${idToken}` },
            }
        );
        if (!res.ok) return null;
        const parsed = await safeParseJsonResponse<{
            connected: boolean;
            mediaList?: {
                id: number;
                progress: number | null;
                status: string | null;
                repeat: number | null;
            } | null;
        }>(res, "Failed to fetch media entry");
        return parsed.data ?? null;
    } catch {
        return null;
    }
}
