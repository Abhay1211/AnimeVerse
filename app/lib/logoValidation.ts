/**
 * Logo validation utility for AnimeVerse.
 *
 * An anime logo is eligible only if it is a non-empty, usable URL string.
 * Missing, null, undefined, empty, whitespace-only, or malformed URLs are
 * rejected as invalid.
 */
export function isValidLogoUrl(url: unknown): url is string {
    if (typeof url !== "string") return false;

    const trimmed = url.trim();
    if (
        !trimmed ||
        trimmed === "null" ||
        trimmed === "undefined" ||
        trimmed === "about:blank"
    ) {
        return false;
    }

    // Absolute http/https URL
    if (/^https?:\/\//i.test(trimmed)) {
        try {
            const parsed = new URL(trimmed);
            return (
                (parsed.protocol === "http:" || parsed.protocol === "https:") &&
                Boolean(parsed.hostname) &&
                parsed.hostname.includes(".")
            );
        } catch {
            return false;
        }
    }

    // Root-relative static asset path (e.g., "/images/logos/show.png")
    if (
        trimmed.startsWith("/") &&
        !trimmed.startsWith("//") &&
        trimmed.length > 1 &&
        !trimmed.includes("\n") &&
        !trimmed.includes("\r")
    ) {
        return true;
    }

    return false;
}

