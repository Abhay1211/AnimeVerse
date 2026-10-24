import { getApps, initializeApp, cert, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

let adminAppInstance: App | null = null;

export function isFirebaseAdminConfigured(): boolean {
    if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) return true;
    const projectId =
        process.env.FIREBASE_PROJECT_ID ||
        process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY;
    return Boolean(projectId && clientEmail && privateKey);
}

export function getFirebaseAdminApp(): App {
    if (typeof window !== "undefined") {
        throw new Error("Firebase Admin SDK can only be used on the server.");
    }

    if (adminAppInstance) return adminAppInstance;

    const existingApps = getApps();
    if (existingApps.length > 0 && existingApps[0]) {
        adminAppInstance = existingApps[0];
        return adminAppInstance;
    }

    let credentialOptions: {
        projectId?: string;
        clientEmail?: string;
        privateKey?: string;
    } | null = null;

    if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
        try {
            const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY.trim();
            const decoded = raw.startsWith("{")
                ? raw
                : Buffer.from(raw, "base64").toString("utf8");
            const parsed = JSON.parse(decoded);
            credentialOptions = {
                projectId: parsed.project_id || parsed.projectId,
                clientEmail: parsed.client_email || parsed.clientEmail,
                privateKey: (parsed.private_key || parsed.privateKey || "").replace(
                    /\\n/g,
                    "\n"
                ),
            };
        } catch (err) {
            console.error("Failed to parse FIREBASE_SERVICE_ACCOUNT_KEY:", err);
        }
    }

    if (!credentialOptions || !credentialOptions.privateKey) {
        const projectId =
            process.env.FIREBASE_PROJECT_ID ||
            process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
        const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
        const privateKey = (process.env.FIREBASE_PRIVATE_KEY || "").replace(
            /\\n/g,
            "\n"
        );

        if (projectId && clientEmail && privateKey) {
            credentialOptions = { projectId, clientEmail, privateKey };
        }
    }

    if (
        !credentialOptions ||
        !credentialOptions.projectId ||
        !credentialOptions.clientEmail ||
        !credentialOptions.privateKey
    ) {
        throw new Error(
            "Firebase Admin credentials are not configured. Please define FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, and FIREBASE_PROJECT_ID in .env.local."
        );
    }

    adminAppInstance = initializeApp({
        credential: cert({
            projectId: credentialOptions.projectId,
            clientEmail: credentialOptions.clientEmail,
            privateKey: credentialOptions.privateKey,
        }),
    });

    return adminAppInstance;
}

export function getAdminAuth(): Auth {
    return getAuth(getFirebaseAdminApp());
}

export function getAdminDb(): Firestore {
    return getFirestore(getFirebaseAdminApp());
}
