import { NextResponse } from "next/server";

export async function GET(request: Request) {
    const clientId = process.env.ANILIST_CLIENT_ID || process.env.NEXT_PUBLIC_ANILIST_CLIENT_ID;

    const { searchParams } = new URL(request.url);
    const redirectUri = searchParams.get("redirectUri") || "";

    if (!clientId) {
        return NextResponse.json({
            configured: false,
            message:
                "AniList OAuth credentials are not configured. To enable AniList account connection, add ANILIST_CLIENT_ID and ANILIST_CLIENT_SECRET to your .env.local file.",
        });
    }

    const authUrl = `https://anilist.co/api/v2/oauth/authorize?client_id=${encodeURIComponent(
        clientId
    )}&response_type=code${
        redirectUri ? `&redirect_uri=${encodeURIComponent(redirectUri)}` : ""
    }`;

    return NextResponse.json({
        configured: true,
        authUrl,
    });
}
