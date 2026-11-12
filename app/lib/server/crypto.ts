import crypto from "crypto";
import { getAdminAuth } from "./firebaseAdmin";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH_BYTES = 12; // 96 bits standard for GCM

export interface EncryptedData {
    ciphertext: string;
    iv: string;
    tag: string;
}

function getEncryptionKey(): Buffer {
    let rawKey = process.env.ANILIST_TOKEN_ENCRYPTION_KEY?.trim();
    if (!rawKey) {
        throw new Error(
            "ANILIST_TOKEN_ENCRYPTION_KEY is not defined in server environment variables."
        );
    }

    // Strip surrounding double or single quotes if present (common Vercel env var formatting artifact)
    if (
        (rawKey.startsWith('"') && rawKey.endsWith('"')) ||
        (rawKey.startsWith("'") && rawKey.endsWith("'"))
    ) {
        rawKey = rawKey.slice(1, -1).trim();
    }

    // Support 64-character hex string (32 bytes) or raw 32-character utf-8 string
    if (rawKey.length === 64 && /^[0-9a-fA-F]+$/.test(rawKey)) {
        return Buffer.from(rawKey, "hex");
    }

    const buf = Buffer.from(rawKey, "utf-8");
    if (buf.length === 32) {
        return buf;
    }

    throw new Error(
        "ANILIST_TOKEN_ENCRYPTION_KEY must be exactly 32 bytes (64 hexadecimal characters)."
    );
}

/**
 * Encrypt a sensitive token using AES-256-GCM with a dedicated key and random IV.
 */
export function encryptToken(plainText: string): EncryptedData {
    const key = getEncryptionKey();
    const iv = crypto.randomBytes(IV_LENGTH_BYTES);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

    let ciphertext = cipher.update(plainText, "utf8", "hex");
    ciphertext += cipher.final("hex");
    const tag = cipher.getAuthTag();

    return {
        ciphertext,
        iv: iv.toString("hex"),
        tag: tag.toString("hex"),
    };
}

/**
 * Decrypt an AES-256-GCM encrypted token, validating the authentication tag.
 */
export function decryptToken(encrypted: EncryptedData): string {
    const key = getEncryptionKey();
    const iv = Buffer.from(encrypted.iv, "hex");
    const tag = Buffer.from(encrypted.tag, "hex");
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);

    let decrypted = decipher.update(encrypted.ciphertext, "hex", "utf8");
    decrypted += decipher.final("utf8");

    return decrypted;
}

/**
 * Extract and cryptographically verify the Firebase Auth ID Token from the request's Authorization header.
 * Returns the verified Firebase UID. Throws an Error if token is missing, expired, or invalid.
 */
export async function verifyFirebaseUser(request: Request): Promise<string> {
    const authHeader = request.headers.get("authorization") || "";
    const match = authHeader.match(/^Bearer\s+(.+)$/i);

    if (!match || !match[1]) {
        throw new Error("Missing or invalid Authorization header. Bearer ID token is required.");
    }

    const idToken = match[1].trim();
    const adminAuth = getAdminAuth();
    const decodedToken = await adminAuth.verifyIdToken(idToken);

    if (!decodedToken || !decodedToken.uid) {
        throw new Error("Invalid or unverified Firebase ID token.");
    }

    return decodedToken.uid;
}
