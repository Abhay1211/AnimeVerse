import { NextResponse } from "next/server";

export async function POST(request: Request) {
    try {
        const clientId = process.env.ANILIST_CLIENT_ID || process.env.NEXT_PUBLIC_ANILIST_CLIENT_ID;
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

        const body = await request.json().catch(() => ({}));
        const code = typeof body.code === "string" ? body.code.trim() : "";
        const redirectUri =
            typeof body.redirectUri === "string" ? body.redirectUri.trim() : "";

        if (!code) {
            return NextResponse.json(
                { error: "MISSING_CODE", message: "Authorization code is required." },
                { status: 400 }
            );
        }

        // Exchange authorization code for token with AniList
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
            console.error("AniList token exchange failed:", tokenResponse.status, errorBody);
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
                { error: "NO_ACCESS_TOKEN", message: "No access token received from AniList." },
                { status: 400 }
            );
        }

        // Fetch viewer identity from AniList GraphQL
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
                { error: "VIEWER_QUERY_FAILED", message: "Failed to fetch AniList viewer profile." },
                { status: 400 }
            );
        }

        const viewerData = await viewerResponse.json();
        const viewer = viewerData?.data?.Viewer;

        if (!viewer) {
            return NextResponse.json(
                { error: "NO_VIEWER_DATA", message: "AniList user profile not found." },
                { status: 404 }
            );
        }

        // Return only safe, non-sensitive profile information. Access token is NOT returned.
        return NextResponse.json({
            success: true,
            anilist: {
                id: viewer.id,
                username: viewer.name,
                avatar: viewer.avatar?.large || viewer.avatar?.medium || "",
                siteUrl: viewer.siteUrl || `https://anilist.co/user/${viewer.name}`,
                connectedAt: Date.now(),
            },
        });
    } catch (error) {
        console.error("AniList exchange error:", error);
        return NextResponse.json(
            { error: "INTERNAL_ERROR", message: "Internal error processing AniList connection." },
            { status: 500 }
        );
    }
}
