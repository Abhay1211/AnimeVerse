"use client";

/**
 * Client-side profile image upload helper for AnimeVerse.
 *
 * Uploads images via the same-origin Next.js server route (/api/profile/upload),
 * which securely proxies to Cloudinary.
 *
 * Direct browser calls to api.cloudinary.com are completely avoided.
 */

import { getFirebaseAuth } from "./firebase";

export const PROFILE_UPLOAD_API_URL = "/api/profile/upload";

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_TYPES = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
];

export function validateImageFile(file: File): { ok: boolean; error?: string } {
    if (!file) {
        return { ok: false, error: "No file selected." };
    }
    if (!ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
        return {
            ok: false,
            error: "Only JPG, PNG, and WebP images are allowed.",
        };
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
        return {
            ok: false,
            error: "Image size exceeds the 5MB limit. Please choose a smaller image.",
        };
    }
    return { ok: true };
}

/**
 * Uploads an image file to the same-origin AnimeVerse API route (/api/profile/upload).
 *
 * Enforces client-side validation and an AbortController timeout.
 *
 * @param file The image File to upload
 * @param timeoutMs Timeout in milliseconds (default: 25,000ms / 25s)
 * @param token Optional Firebase ID token override
 * @returns The secure image URL string
 */
export async function uploadProfileImage(
    file: File,
    timeoutMs = 25000,
    token?: string
): Promise<string> {
    const validation = validateImageFile(file);
    if (!validation.ok) {
        throw new Error(validation.error || "Invalid image file.");
    }

    let idToken = token;
    if (!idToken) {
        const auth = getFirebaseAuth();
        const currentUser = auth.currentUser;
        if (!currentUser) {
            throw new Error("You must be signed in to upload a profile image.");
        }
        idToken = await currentUser.getIdToken();
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
        controller.abort();
    }, timeoutMs);

    const formData = new FormData();
    formData.append("file", file);

    try {
        const response = await fetch(PROFILE_UPLOAD_API_URL, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${idToken}`,
            },
            body: formData,
            signal: controller.signal,
        });

        const data = await response.json().catch(() => null);

        if (!response.ok) {
            const message =
                data &&
                typeof data === "object" &&
                typeof data.message === "string"
                    ? data.message
                    : `Upload failed (HTTP ${response.status}).`;
            throw new Error(message);
        }

        if (!data || typeof data.secure_url !== "string") {
            throw new Error("Server did not return a valid secure image URL.");
        }

        return data.secure_url;
    } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
            throw new Error(
                "Upload timed out after 25 seconds. Please check your network connection and try again."
            );
        }
        if (
            err instanceof TypeError &&
            err.message.toLowerCase().includes("failed to fetch")
        ) {
            throw new Error(
                "Network error connecting to AnimeVerse upload service. Please check your connection."
            );
        }
        if (err instanceof Error) {
            throw err;
        }
        throw new Error("Failed to upload image. Please try again.");
    } finally {
        clearTimeout(timeoutId);
    }
}

// Alias for backwards compatibility
export const uploadToCloudinary = uploadProfileImage;
