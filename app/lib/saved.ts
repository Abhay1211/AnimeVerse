/**
 * Saved / Watchlist data helper.
 *
 * Firestore layout: users/{uid}/saved/{animeId}
 *   { animeId: string, title: string, poster: string, savedAt: Timestamp,
 *     updatedAt: Timestamp, status: "watching" | "plan" | "on_hold" | "completed" | "dropped" }
 *
 * `status` is the unified Library shelf.
 */

import {
    collection,
    deleteDoc,
    doc,
    getDoc,
    getDocs,
    onSnapshot,
    serverTimestamp,
    setDoc,
    Timestamp,
} from "firebase/firestore";

import { getFirebaseAuth, getFirebaseDb } from "./firebase";

const MAX_RESULTS = 100;

export type LibraryStatus =
    | "watching"
    | "plan"
    | "on_hold"
    | "completed"
    | "dropped";

export const LIBRARY_STATUSES: LibraryStatus[] = [
    "watching",
    "plan",
    "on_hold",
    "completed",
    "dropped",
];

export function toLibraryStatus(value: unknown): LibraryStatus | null {
    return typeof value === "string" &&
        (LIBRARY_STATUSES as string[]).includes(value)
        ? (value as LibraryStatus)
        : null;
}

export interface SavedAnimeInput {
    animeId: string;
    title: string;
    poster: string;
}

export interface SavedAnimeItem extends SavedAnimeInput {
    /** Epoch ms, or null while the server timestamp is still resolving. */
    savedAt: number | null;
    /** Explicit Library shelf; defaults to "plan". */
    status: LibraryStatus | null;
}

function savedDoc(uid: string, animeId: string) {
    return doc(getFirebaseDb(), "users", uid, "saved", animeId);
}

function isCurrentUser(uid: string): boolean {
    return getFirebaseAuth().currentUser?.uid === uid;
}

export async function saveAnime(
    uid: string,
    entry: SavedAnimeInput,
    status: LibraryStatus = "plan"
): Promise<void> {
    if (!entry.animeId || !isCurrentUser(uid)) return;

    const validatedStatus = toLibraryStatus(status) ?? "plan";

    await setDoc(
        savedDoc(uid, entry.animeId),
        {
            animeId: entry.animeId,
            title: entry.title,
            poster: entry.poster,
            status: validatedStatus,
            savedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        },
        { merge: true }
    );
}

export async function unsaveAnime(
    uid: string,
    animeId: string
): Promise<void> {
    if (!animeId || !isCurrentUser(uid)) return;
    await deleteDoc(savedDoc(uid, animeId));
}

/**
 * Set (or change) an anime's Library shelf. Upserts the `saved` doc.
 */
export async function setLibraryStatus(
    uid: string,
    entry: SavedAnimeInput,
    status: LibraryStatus
): Promise<void> {
    if (!entry.animeId || !isCurrentUser(uid)) return;
    const validatedStatus = toLibraryStatus(status);
    if (!validatedStatus) return;

    const ref = savedDoc(uid, entry.animeId);
    const existing = await getDoc(ref);

    await setDoc(
        ref,
        existing.exists()
            ? {
                  status: validatedStatus,
                  updatedAt: serverTimestamp(),
              }
            : {
                  animeId: entry.animeId,
                  title: entry.title,
                  poster: entry.poster,
                  status: validatedStatus,
                  savedAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
              },
        { merge: true }
    );
}

export async function isAnimeSaved(
    uid: string,
    animeId: string
): Promise<boolean> {
    if (!animeId || !isCurrentUser(uid)) return false;
    const snapshot = await getDoc(savedDoc(uid, animeId));
    return snapshot.exists();
}

export async function getSavedAnime(
    uid: string,
    animeId: string
): Promise<{ exists: boolean; status: LibraryStatus | null }> {
    if (!animeId || !isCurrentUser(uid)) {
        return { exists: false, status: null };
    }
    const snapshot = await getDoc(savedDoc(uid, animeId));
    if (!snapshot.exists()) {
        return { exists: false, status: null };
    }
    const data = snapshot.data();
    return {
        exists: true,
        status: toLibraryStatus(data.status) ?? "plan",
    };
}

export async function fetchSavedAnime(
    uid: string
): Promise<SavedAnimeItem[]> {
    if (!isCurrentUser(uid)) return [];

    const snapshot = await getDocs(
        collection(getFirebaseDb(), "users", uid, "saved")
    );

    const items: SavedAnimeItem[] = snapshot.docs.map((entry) => {
        const data = entry.data();
        const savedAt = data.savedAt;
        const updatedAt = data.updatedAt;

        let savedAtMs: number | null = null;
        if (savedAt instanceof Timestamp) {
            savedAtMs = savedAt.toMillis();
        } else if (typeof savedAt === "number") {
            savedAtMs = savedAt;
        }

        let updatedAtMs: number | null = null;
        if (updatedAt instanceof Timestamp) {
            updatedAtMs = updatedAt.toMillis();
        } else if (typeof updatedAt === "number") {
            updatedAtMs = updatedAt;
        }

        return {
            animeId:
                typeof data.animeId === "string" ? data.animeId : entry.id,
            title: typeof data.title === "string" ? data.title : "Untitled",
            poster: typeof data.poster === "string" ? data.poster : "",
            savedAt: savedAtMs ?? updatedAtMs ?? null,
            status: toLibraryStatus(data.status) ?? "plan",
        };
    });

    items.sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0));
    return items.slice(0, MAX_RESULTS);
}

/**
 * Real-time listener for the user's saved anime library.
 * Sorts in memory to avoid Firestore query dropping documents that lack or have pending timestamps.
 */
export function subscribeSavedAnime(
    uid: string,
    onUpdate: (items: SavedAnimeItem[]) => void,
    onError?: (error: Error) => void
): () => void {
    if (!uid) {
        onUpdate([]);
        return () => {};
    }

    const colRef = collection(getFirebaseDb(), "users", uid, "saved");

    return onSnapshot(
        colRef,
        (snapshot) => {
            const items: SavedAnimeItem[] = snapshot.docs.map((docSnap) => {
                const data = docSnap.data();
                const savedAt = data.savedAt;
                const updatedAt = data.updatedAt;

                let savedAtMs: number | null = null;
                if (savedAt instanceof Timestamp) {
                    savedAtMs = savedAt.toMillis();
                } else if (typeof savedAt === "number") {
                    savedAtMs = savedAt;
                }

                let updatedAtMs: number | null = null;
                if (updatedAt instanceof Timestamp) {
                    updatedAtMs = updatedAt.toMillis();
                } else if (typeof updatedAt === "number") {
                    updatedAtMs = updatedAt;
                }

                return {
                    animeId:
                        typeof data.animeId === "string" && data.animeId
                            ? data.animeId
                            : docSnap.id,
                    title:
                        typeof data.title === "string" ? data.title : "Untitled",
                    poster: typeof data.poster === "string" ? data.poster : "",
                    savedAt: savedAtMs ?? updatedAtMs ?? null,
                    status: toLibraryStatus(data.status) ?? "plan",
                };
            });

            items.sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0));
            onUpdate(items);
        },
        (error) => {
            if (process.env.NODE_ENV !== "production") {
                console.error("subscribeSavedAnime error:", error);
            }
            onError?.(error);
        }
    );
}
