/**
 * Reusable date and timestamp formatting helpers for AnimeVerse.
 */

const MONTHS = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
] as const;

/**
 * Normalizes any timestamp representation (number ms, Date, string ISO, Firebase Timestamp)
 * into a valid Date object or null.
 */
export function normalizeTimestamp(input: unknown): Date | null {
    if (!input) return null;
    if (input instanceof Date) {
        return Number.isNaN(input.getTime()) ? null : input;
    }
    if (typeof input === "number") {
        if (!Number.isFinite(input) || input <= 0) return null;
        const d = new Date(input);
        return Number.isNaN(d.getTime()) ? null : d;
    }
    if (typeof input === "string") {
        const d = new Date(input);
        return Number.isNaN(d.getTime()) ? null : d;
    }
    if (typeof input === "object" && input !== null) {
        // Firebase Timestamp or duck-typed object with toMillis()
        if (
            "toMillis" in input &&
            typeof (input as { toMillis: unknown }).toMillis === "function"
        ) {
            const ms = (input as { toMillis: () => number }).toMillis();
            const d = new Date(ms);
            return Number.isNaN(d.getTime()) ? null : d;
        }
        // Firestore Timestamp with seconds and nanoseconds
        if (
            "seconds" in input &&
            typeof (input as { seconds: unknown }).seconds === "number"
        ) {
            const sec = (input as { seconds: number; nanoseconds?: number }).seconds;
            const nano =
                (input as { seconds: number; nanoseconds?: number }).nanoseconds ?? 0;
            const ms = sec * 1000 + Math.floor(nano / 1000000);
            const d = new Date(ms);
            return Number.isNaN(d.getTime()) ? null : d;
        }
    }
    return null;
}

/**
 * Formats a timestamp into exact local time:
 * "DD MMM YYYY, HH:MM:SS AM/PM" (e.g. "06 Oct 2026, 05:12:43 AM")
 */
export function formatExactWatchTimestamp(input: unknown): string {
    const date = normalizeTimestamp(input);
    if (!date) return "—";

    const day = String(date.getDate()).padStart(2, "0");
    const month = MONTHS[date.getMonth()];
    const year = date.getFullYear();

    let hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const seconds = String(date.getSeconds()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    const hoursStr = String(hours).padStart(2, "0");

    return `${day} ${month} ${year}, ${hoursStr}:${minutes}:${seconds} ${ampm}`;
}

/**
 * Converts seconds into a compact minute string, e.g. "12m".
 */
export function formatMinutes(seconds: number | null | undefined): string {
    if (!seconds || seconds <= 0) return "0m";
    const mins = Math.floor(seconds / 60);
    return `${mins}m`;
}
