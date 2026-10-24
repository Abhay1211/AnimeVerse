"use client";

import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    limit,
    onSnapshot,
    orderBy,
    query,
    serverTimestamp,
    type Timestamp,
} from "firebase/firestore";
import { getFirebaseDb, getFirebaseAuth } from "./firebase";
import { fetchUserProfileData } from "./profileStorage";

export interface CommentItem {
    id: string;
    animeId: string;
    episode: number;
    userId: string;
    username: string;
    userAvatar: string | null;
    text: string;
    createdAt: Timestamp | null;
}

export interface AddCommentInput {
    animeId: string;
    episode: number;
    isMovie: boolean;
    text: string;
}

/**
 * Returns a uniform identifier scoping comments per anime episode or movie.
 */
export function getCommentScopeId(
    animeId: string,
    episode: number,
    isMovie: boolean
): string {
    return isMovie ? `${animeId}_movie` : `${animeId}_ep_${episode}`;
}

/**
 * Formats a Firestore Timestamp into a human-readable relative or short date string.
 */
export function formatCommentTimestamp(
    timestamp: Timestamp | null | undefined
): string {
    if (!timestamp) return "Just now";
    const date = timestamp.toDate();
    const now = Date.now();
    const diffSec = Math.floor((now - date.getTime()) / 1000);

    if (diffSec < 60) return "Just now";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;

    return date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year:
            date.getFullYear() !== new Date().getFullYear()
                ? "numeric"
                : undefined,
    });
}

/**
 * Subscribes in real-time to comments for a specific anime episode or movie.
 * Accessible to all visitors including logged-out users.
 */
export function subscribeToComments(
    animeId: string,
    episode: number,
    isMovie: boolean,
    onData: (comments: CommentItem[]) => void,
    onError: (err: Error) => void
): () => void {
    if (!animeId) {
        onData([]);
        return () => {};
    }

    const db = getFirebaseDb();
    const scopeId = getCommentScopeId(animeId, episode, isMovie);
    const commentsCol = collection(db, "anime_comments", scopeId, "comments");
    const q = query(commentsCol, orderBy("createdAt", "desc"), limit(100));

    return onSnapshot(
        q,
        (snapshot) => {
            const items: CommentItem[] = [];
            snapshot.forEach((docSnap) => {
                const data = docSnap.data();
                items.push({
                    id: docSnap.id,
                    animeId: String(data.animeId || animeId),
                    episode:
                        typeof data.episode === "number"
                            ? data.episode
                            : episode,
                    userId: String(data.userId || ""),
                    username: String(data.username || "Anime Fan"),
                    userAvatar:
                        typeof data.userAvatar === "string"
                            ? data.userAvatar
                            : null,
                    text: String(data.text || ""),
                    createdAt: data.createdAt ?? null,
                });
            });
            onData(items);
        },
        (error) => {
            console.error("Comments subscription error:", error);
            onError(error);
        }
    );
}

/**
 * Submits a new comment to Firestore on behalf of the signed-in user.
 */
export async function addComment(input: AddCommentInput): Promise<string> {
    const auth = getFirebaseAuth();
    const user = auth.currentUser;
    if (!user) {
        throw new Error("You must be signed in to post a comment.");
    }

    const trimmed = input.text.trim();
    if (!trimmed) {
        throw new Error("Comment cannot be empty.");
    }
    if (trimmed.length > 1000) {
        throw new Error("Comment exceeds the 1,000 character limit.");
    }

    const username =
        user.displayName?.trim() ||
        user.email?.split("@")[0] ||
        "AnimeVerse Fan";
    let userAvatar = user.photoURL || null;
    if (!userAvatar) {
        try {
            const profile = await fetchUserProfileData(user.uid);
            userAvatar = profile?.photoURL || profile?.anilist?.avatar || null;
        } catch {
            // fallback gracefully to null
        }
    }

    const db = getFirebaseDb();
    const scopeId = getCommentScopeId(
        input.animeId,
        input.episode,
        input.isMovie
    );
    const commentsCol = collection(db, "anime_comments", scopeId, "comments");

    const docRef = await addDoc(commentsCol, {
        animeId: input.animeId,
        episode: input.episode,
        userId: user.uid,
        username,
        userAvatar,
        text: trimmed,
        createdAt: serverTimestamp(),
    });

    return docRef.id;
}

/**
 * Deletes a comment created by the authenticated user.
 */
export async function deleteComment(
    animeId: string,
    episode: number,
    isMovie: boolean,
    commentId: string
): Promise<void> {
    const auth = getFirebaseAuth();
    const user = auth.currentUser;
    if (!user) {
        throw new Error("You must be signed in to delete a comment.");
    }

    const db = getFirebaseDb();
    const scopeId = getCommentScopeId(animeId, episode, isMovie);
    const docRef = doc(db, "anime_comments", scopeId, "comments", commentId);

    await deleteDoc(docRef);
}
