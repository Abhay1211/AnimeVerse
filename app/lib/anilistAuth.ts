"use client";

import { doc, setDoc, updateDoc, deleteField } from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb } from "./firebase";

export interface AniListConnectionData {
    id: number;
    username: string;
    avatar?: string;
    siteUrl?: string;
    connectedAt: number;
}

export async function getAniListAuthUrl(
    redirectUri: string
): Promise<{ configured: boolean; authUrl?: string; message?: string }> {
    try {
        const response = await fetch(
            `/api/auth/anilist/authorize?redirectUri=${encodeURIComponent(
                redirectUri
            )}`
        );
        if (!response.ok) {
            return {
                configured: false,
                message: "Unable to retrieve AniList authorization endpoint.",
            };
        }
        return await response.json();
    } catch {
        return {
            configured: false,
            message: "Unable to check AniList authorization configuration.",
        };
    }
}

export async function exchangeAniListCode(
    code: string,
    redirectUri: string
): Promise<AniListConnectionData> {
    const response = await fetch("/api/auth/anilist/exchange", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, redirectUri }),
    });

    const data = await response.json();

    if (!response.ok || !data.success || !data.anilist) {
        throw new Error(data.message || "Failed to exchange AniList code.");
    }

    return data.anilist as AniListConnectionData;
}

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

export async function disconnectAniList(uid: string): Promise<void> {
    const auth = getFirebaseAuth();
    if (auth.currentUser && auth.currentUser.uid !== uid) {
        throw new Error("You can only modify your own account.");
    }

    const db = getFirebaseDb();
    try {
        await updateDoc(doc(db, "users", uid), {
            anilist: deleteField(),
        });
    } catch {
        // Fallback if document structure doesn't support updateDoc
        await setDoc(
            doc(db, "users", uid),
            { anilist: null },
            { merge: true }
        );
    }
}
