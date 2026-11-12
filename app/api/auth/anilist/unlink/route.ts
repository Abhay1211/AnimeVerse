import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { verifyFirebaseUser } from "../../../../lib/server/crypto";
import { getAdminDb } from "../../../../lib/server/firebaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
    try {
        let verifiedUid: string;
        try {
            verifiedUid = await verifyFirebaseUser(request);
        } catch (authErr) {
            return NextResponse.json(
                {
                    error: "UNAUTHORIZED",
                    message:
                        authErr instanceof Error
                            ? authErr.message
                            : "Authentication required to unlink AniList account.",
                },
                { status: 401 }
            );
        }

        const adminDb = getAdminDb();

        // 1. Delete vaulted secret (access token)
        await adminDb.collection("user_secrets").doc(verifiedUid).delete();

        // 2. Remove anilist connection metadata from users/{uid}
        try {
            await adminDb.collection("users").doc(verifiedUid).update({
                anilist: FieldValue.delete(),
            });
        } catch {
            await adminDb.collection("users").doc(verifiedUid).set(
                { anilist: null },
                { merge: true }
            );
        }

        return NextResponse.json({
            success: true,
            message: "AniList account unlinked successfully.",
        });
    } catch (err) {
        console.error("Error unlinking AniList account:", err);
        return NextResponse.json(
            {
                error: "INTERNAL_ERROR",
                message: "Failed to unlink AniList account.",
            },
            { status: 500 }
        );
    }
}
