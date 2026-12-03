const ALLOWED_REDIRECT_PATHS = new Set(["/profile", "/profile/anilist"]);

function getConfiguredTrustedOrigins(): Set<string> {
    const origins = new Set<string>();
    const candidates = [
        process.env.ANILIST_REDIRECT_ORIGIN,
        process.env.NEXT_PUBLIC_APP_URL,
        process.env.NEXT_PUBLIC_SITE_URL,
        process.env.APP_URL,
    ];

    for (const raw of candidates) {
        if (!raw) continue;
        try {
            const parsed = new URL(raw.trim());
            if (parsed.protocol === "https:" || parsed.protocol === "http:") {
                origins.add(parsed.origin);
            }
        } catch {
            // Ignore malformed env value
        }
    }

    if (process.env.VERCEL_URL) {
        try {
            const parsed = new URL(`https://${process.env.VERCEL_URL.trim()}`);
            origins.add(parsed.origin);
        } catch {
            // Ignore malformed VERCEL_URL
        }
    }

    return origins;
}

function isLoopbackOrigin(origin: string): boolean {
    try {
        const parsed = new URL(origin);
        return (
            parsed.protocol === "http:" &&
            (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
        );
    } catch {
        return false;
    }
}

export type RedirectValidationResult =
    | { ok: true; redirectUri: string }
    | { ok: false; message: string };

/**
 * Validates AniList OAuth `redirectUri` against trusted server-side origins
 * and exact allowed callback paths (`/profile` and `/profile/anilist`).
 * Never trusts `Host`, `X-Forwarded-Host`, or `X-Forwarded-Proto` headers
 * for arbitrary origins.
 */
export function validateAniListRedirectUri(
    rawRedirectUri: string,
    request: Request
): RedirectValidationResult {
    const trimmed = rawRedirectUri.trim();
    if (!trimmed) {
        return { ok: true, redirectUri: "" };
    }

    // Reject protocol-relative URLs, backslashes, or encoded path separators/traversal
    if (
        trimmed.startsWith("//") ||
        trimmed.includes("\\") ||
        /%2f|%5c|\.\./i.test(trimmed)
    ) {
        return { ok: false, message: "Invalid redirect URI." };
    }

    let parsed: URL;
    try {
        parsed = new URL(trimmed);
    } catch {
        return { ok: false, message: "Invalid redirect URI." };
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return { ok: false, message: "Invalid redirect URI protocol." };
    }

    if (parsed.username || parsed.password || parsed.search || parsed.hash) {
        return { ok: false, message: "Invalid redirect URI." };
    }

    if (!ALLOWED_REDIRECT_PATHS.has(parsed.pathname)) {
        return { ok: false, message: "Invalid redirect URI path." };
    }

    const trustedOrigins = getConfiguredTrustedOrigins();

    // Reject forwarded host/proto spoofing: only check configured origins, or
    // strict loopback `localhost` / `127.0.0.1` when no forwarded host is present.
    const forwardedHost = request.headers.get("x-forwarded-host");
    if (trustedOrigins.size > 0) {
        if (!trustedOrigins.has(parsed.origin)) {
            return { ok: false, message: "Untrusted redirect URI origin." };
        }
    } else {
        // No explicit app URL configured: only permit exact loopback origin matching
        // the non-forwarded request URL origin (supports local dev/next start).
        let reqOrigin = "";
        try {
            reqOrigin = new URL(request.url).origin;
        } catch {
            reqOrigin = "";
        }
        if (
            forwardedHost ||
            !isLoopbackOrigin(parsed.origin) ||
            parsed.origin !== reqOrigin
        ) {
            return { ok: false, message: "Untrusted redirect URI origin." };
        }
    }

    return { ok: true, redirectUri: `${parsed.origin}${parsed.pathname}` };
}
