"use client";

import { updateProfile } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";

import { uploadToCloudinary, validateImageFile } from "./cloudinaryUpload";
import { getFirebaseAuth, getFirebaseDb } from "./firebase";
import { refreshAuthUser } from "./useAuthUser";

export { validateImageFile } from "./cloudinaryUpload";

export interface UserProfileData {
    displayName?: string;
    email?: string;
    photoURL?: string;
    bannerURL?: string;
    anilist?: {
        id: number;
        username: string;
        avatar?: string;
        siteUrl?: string;
        connectedAt?: number;
    } | null;
    createdAt?: number | null;
}

/**
 * Upload a user profile avatar to Cloudinary and update:
 * 1. Firebase Auth photoURL
 * 2. Firestore users/{uid}.photoURL
 * 3. Local Auth state (via refreshAuthUser)
 */
export async function uploadProfileAvatar(
    uid: string,
    file: File
): Promise<string> {
    const auth = getFirebaseAuth();
    if (auth.currentUser?.uid !== uid) {
        throw new Error("You can only upload images for your own account.");
    }

    const validation = validateImageFile(file);
    if (!validation.ok) {
        throw new Error(validation.error || "Invalid image file.");
    }

    // 1. Upload to Cloudinary via server upload API
    const secureUrl = await uploadToCloudinary(file);

    // 2. Update Firebase Auth profile
    if (auth.currentUser) {
        await updateProfile(auth.currentUser, { photoURL: secureUrl });
    }

    // 3. Update Firestore user document
    const db = getFirebaseDb();
    await setDoc(
        doc(db, "users", uid),
        { photoURL: secureUrl },
        { merge: true }
    );

    // 4. Refresh global user state across navbar, account menu, and profile
    refreshAuthUser();
    return secureUrl;
}

/**
 * Upload a user profile banner to Cloudinary and store the URL in Firestore user doc (bannerURL).
 */
export async function uploadProfileBanner(
    uid: string,
    file: File
): Promise<string> {
    const auth = getFirebaseAuth();
    if (auth.currentUser?.uid !== uid) {
        throw new Error("You can only upload images for your own account.");
    }

    const validation = validateImageFile(file);
    if (!validation.ok) {
        throw new Error(validation.error || "Invalid image file.");
    }

    // 1. Upload to Cloudinary via server upload API
    const secureUrl = await uploadToCloudinary(file);

    // 2. Update Firestore user document
    const db = getFirebaseDb();
    await setDoc(
        doc(db, "users", uid),
        { bannerURL: secureUrl },
        { merge: true }
    );

    return secureUrl;
}

/**
 * Remove custom profile banner from user profile in Firestore.
 * Does not call Cloudinary deletion API since browser cannot safely delete unsigned assets.
 */
export async function removeProfileBanner(uid: string): Promise<void> {
    const auth = getFirebaseAuth();
    if (auth.currentUser?.uid !== uid) {
        throw new Error("You can only modify your own account.");
    }

    const db = getFirebaseDb();
    await setDoc(
        doc(db, "users", uid),
        { bannerURL: "" },
        { merge: true }
    );
}

/**
 * Fetch user document data from Firestore (including bannerURL, anilist connection, etc.).
 */
export async function fetchUserProfileData(
    uid: string
): Promise<UserProfileData | null> {
    const auth = getFirebaseAuth();
    if (auth.currentUser && auth.currentUser.uid !== uid) return null;

    try {
        const snapshot = await getDoc(doc(getFirebaseDb(), "users", uid));
        if (!snapshot.exists()) return null;
        return snapshot.data() as UserProfileData;
    } catch {
        return null;
    }
}
