import { NextResponse } from "next/server";
import crypto from "crypto";
import { verifyFirebaseUser } from "../../../../lib/server/crypto";
import { getAdminDb } from "../../../../lib/server/firebaseAdmin";
import { validateAniListRedirectUri } from "../../../../lib/server/anilistRedirect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
    try {
        const clientId =
            process.env.ANILIST_CLIENT_ID || process.env.NEXT_PUBLIC_ANILIST_CLIENT_ID;

        if (!clientId) {
            return NextResponse.json({
                configured: false,
                message:
                    "AniList OAuth credentials are not configured. To enable AniList account connection, add ANILIST_CLIENT_ID and ANILIST_CLIENT_SECRET to your .env.local file.",
            });
        }

        // Require authentication: bind OAuth flow to the verified Firebase user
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
                            : "Authentication required to initiate AniList connection.",
                },
                { status: 401 }
            );
        }

        const requestUrl = new URL(request.url);
        const rawRedirectUri = requestUrl.searchParams.get("redirectUri") || "";
        const redirectValidation = validateAniListRedirectUri(rawRedirectUri, request);
        if (!redirectValidation.ok) {
            return NextResponse.json(
                {
                    error: "INVALID_REDIRECT_URI",
                    message: redirectValidation.message,
                },
                { status: 400 }
            );
        }
        const redirectUri = redirectValidation.redirectUri;

        // Generate cryptographically random 32-byte state nonce
        const stateNonce = crypto.randomBytes(32).toString("hex");

        // Save server-side state record with 15-minute validity
        const adminDb = getAdminDb();
        await adminDb.collection("oauth_states").doc(stateNonce).set({
            uid: verifiedUid,
            redirectUri,
            createdAt: Date.now(),
        });

        const authUrl = `https://anilist.co/api/v2/oauth/authorize?client_id=${encodeURIComponent(
            clientId
        )}&response_type=code${
            redirectUri ? `&redirect_uri=${encodeURIComponent(redirectUri)}` : ""
        }&state=${encodeURIComponent(stateNonce)}`;

        const response = NextResponse.json({
            configured: true,
            authUrl,
            state: stateNonce,
        });

        // Set session-bound HttpOnly cookie to enforce double-check against initiating browser
        const isProduction = process.env.NODE_ENV === "production";
        const cookieName = isProduction
            ? "__Host-anilist-oauth-state"
            : "anilist_oauth_state";

        response.cookies.set({
            name: cookieName,
            value: stateNonce,
            httpOnly: true,
            secure: isProduction,
            sameSite: "lax",
            path: "/",
            maxAge: 900, // 15 minutes
        });

        return response;
    } catch (err) {
        console.error("Error in AniList authorize endpoint:", err);
        return NextResponse.json(
            {
                error: "INTERNAL_ERROR",
                message: "Failed to generate AniList authorization endpoint.",
            },
            { status: 500 }
        );
    }
}
