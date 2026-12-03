import { NextResponse } from "next/server";
import { encryptToken, verifyFirebaseUser } from "../../../../lib/server/crypto";
import { getAdminDb } from "../../../../lib/server/firebaseAdmin";
import { validateAniListRedirectUri } from "../../../../lib/server/anilistRedirect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
    try {
        const clientId =
            process.env.ANILIST_CLIENT_ID || process.env.NEXT_PUBLIC_ANILIST_CLIENT_ID;
        const clientSecret = process.env.ANILIST_CLIENT_SECRET;

        if (!clientId || !clientSecret) {
            return NextResponse.json(
                {
                    error: "ANILIST_OAUTH_NOT_CONFIGURED",
                    message:
                        "AniList OAuth is not configured on this server. Please define ANILIST_CLIENT_ID and ANILIST_CLIENT_SECRET in .env.local.",
                },
                { status: 503 }
            );
        }

        // 1. Verify caller's Firebase identity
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
                            : "Authentication required to exchange AniList authorization code.",
                },
                { status: 401 }
            );
        }

        const body = await request.json().catch(() => ({}));
        const code = typeof body.code === "string" ? body.code.trim() : "";
        const state = typeof body.state === "string" ? body.state.trim() : "";
        const rawRedirectUri =
            typeof body.redirectUri === "string" ? body.redirectUri.trim() : "";
        const redirectValidation = validateAniListRedirectUri(rawRedirectUri, request);
        if (!redirectValidation.ok) {
            return NextResponse.json(
                { error: "INVALID_REDIRECT_URI", message: redirectValidation.message },
                { status: 400 }
            );
        }
        const redirectUri = redirectValidation.redirectUri;

        if (!code) {
            return NextResponse.json(
                { error: "MISSING_CODE", message: "Authorization code is required." },
                { status: 400 }
            );
        }

        if (!state) {
            return NextResponse.json(
                {
                    error: "MISSING_STATE",
                    message: "OAuth state parameter is required for CSRF protection.",
                },
                { status: 400 }
            );
        }

        // 2. Validate session-bound state cookie if available
        const isProduction = process.env.NODE_ENV === "production";
        const cookieHeader = request.headers.get("cookie") || "";
        const cookieName = isProduction
            ? "__Host-anilist-oauth-state"
            : "anilist_oauth_state";

        const cookieRegex = new RegExp(`(?:^|;\\s*)${cookieName}=([^;]+)`);
        const cookieMatch = cookieHeader.match(cookieRegex);
        const cookieState = cookieMatch ? decodeURIComponent(cookieMatch[1]) : null;

        // If cookie is present, enforce strict match.
        // If cookie was stripped by browser cross-site redirect policy, the atomic Firestore
        // transaction below strictly validates that this state nonce was issued to verifiedUid.
        if (cookieState && cookieState !== state) {
            return NextResponse.json(
                {
                    error: "INVALID_OAUTH_SESSION",
                    message:
                        "OAuth state does not match the initiating browser session.",
                },
                { status: 403 }
            );
        }

        // 3. Atomically consume server-side single-use state record
        const adminDb = getAdminDb();
        const stateDocRef = adminDb.collection("oauth_states").doc(state);

        try {
            await adminDb.runTransaction(async (tx) => {
                const snap = await tx.get(stateDocRef);
                if (!snap.exists) {
                    throw new Error("OAuth state invalid or already consumed.");
                }
                const data = snap.data();
                if (!data || data.uid !== verifiedUid) {
                    throw new Error(
                        "OAuth state does not match the authenticated user."
                    );
                }
                if (Date.now() - (data.createdAt || 0) > 15 * 60 * 1000) {
                    throw new Error("OAuth state has expired. Please try connecting again.");
                }
                if (typeof data.redirectUri === "string" && data.redirectUri !== redirectUri) {
                    throw new Error("OAuth redirect URI does not match the initiating request.");
                }

                // Single-use: delete immediately in transaction
                tx.delete(stateDocRef);
            });
        } catch (txErr) {
            return NextResponse.json(
                {
                    error: "STATE_CONSUME_FAILED",
                    message:
                        txErr instanceof Error
                            ? txErr.message
                            : "Invalid or expired OAuth state.",
                },
                { status: 403 }
            );
        }

        // 4. Exchange authorization code for access token with AniList
        const tokenResponse = await fetch("https://anilist.co/api/v2/oauth/token", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
            },
            body: JSON.stringify({
                grant_type: "authorization_code",
                client_id: clientId,
                client_secret: clientSecret,
                redirect_uri: redirectUri,
                code,
            }),
        });

        if (!tokenResponse.ok) {
            const errorBody = await tokenResponse.text();
            console.error(
                "AniList token exchange failed:",
                tokenResponse.status,
                errorBody
            );
            return NextResponse.json(
                {
                    error: "TOKEN_EXCHANGE_FAILED",
                    message: "Failed to exchange authorization code with AniList.",
                },
                { status: 400 }
            );
        }

        const tokenData = await tokenResponse.json();
        const accessToken = tokenData.access_token;

        if (!accessToken) {
            return NextResponse.json(
                {
                    error: "NO_ACCESS_TOKEN",
                    message: "No access token received from AniList.",
                },
                { status: 400 }
            );
        }

        // 5. Encrypt access token with dedicated AES-256-GCM key and vault in server-only collection
        const encryptedToken = encryptToken(accessToken);
        await adminDb.collection("user_secrets").doc(verifiedUid).set({
            ciphertext: encryptedToken.ciphertext,
            iv: encryptedToken.iv,
            tag: encryptedToken.tag,
            updatedAt: Date.now(),
        });

        // 6. Fetch viewer identity from AniList GraphQL
        const viewerQuery = `
            query {
                Viewer {
                    id
                    name
                    avatar {
                        large
                        medium
                    }
                    siteUrl
                }
            }
        `;

        const viewerResponse = await fetch("https://graphql.anilist.co", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`,
                Accept: "application/json",
            },
            body: JSON.stringify({ query: viewerQuery }),
        });

        if (!viewerResponse.ok) {
            return NextResponse.json(
                {
                    error: "VIEWER_QUERY_FAILED",
                    message: "Failed to fetch AniList viewer profile.",
                },
                { status: 400 }
            );
        }

        const viewerData = await viewerResponse.json();
        const viewer = viewerData?.data?.Viewer;

        if (!viewer) {
            return NextResponse.json(
                {
                    error: "NO_VIEWER_DATA",
                    message: "AniList user profile not found.",
                },
                { status: 404 }
            );
        }

        const connectionData = {
            id: viewer.id,
            username: viewer.name,
            avatar: viewer.avatar?.large || viewer.avatar?.medium || "",
            siteUrl: viewer.siteUrl || `https://anilist.co/user/${viewer.name}`,
            connectedAt: Date.now(),
        };

        // 7. Persist public connection metadata in users/{uid} via Admin SDK
        await adminDb.collection("users").doc(verifiedUid).set(
            { anilist: connectionData },
            { merge: true }
        );

        // 8. Return response and clear single-use cookie
        const response = NextResponse.json({
            success: true,
            anilist: connectionData,
        });

        response.cookies.set({
            name: cookieName,
            value: "",
            httpOnly: true,
            secure: isProduction,
            sameSite: "lax",
            path: "/",
            maxAge: 0,
        });

        return response;
    } catch (error) {
        console.error("AniList exchange error:", error);
        return NextResponse.json(
            {
                error: "INTERNAL_ERROR",
                message: "Internal error processing AniList connection.",
            },
            { status: 500 }
        );
    }
}
