"use client";

import { useEffect } from "react";

/**
 * Last-resort boundary for failures in the root layout itself. It replaces the
 * entire document, so `globals.css` / Tailwind are NOT available here — the
 * styling is intentionally inline and minimal.
 */
export default function GlobalError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error("Global application error:", error);
    }, [error]);

    return (
        <html lang="en">
            <body
                style={{
                    margin: 0,
                    minHeight: "100vh",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 20,
                    padding: "64px 24px",
                    background: "#0f0d0b",
                    color: "#f5f0e8",
                    fontFamily:
                        '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
                    textAlign: "center",
                }}
            >
                <p
                    style={{
                        margin: 0,
                        fontSize: 11,
                        fontWeight: 700,
                        letterSpacing: "0.24em",
                        textTransform: "uppercase",
                        color: "#c29b68",
                    }}
                >
                    {"ERROR"}
                </p>

                <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: "#f5f0e8" }}>
                    AnimeVerse ran into a problem
                </h1>

                <p
                    style={{
                        margin: 0,
                        maxWidth: 380,
                        fontSize: 13,
                        lineHeight: 1.6,
                        color: "#a89f91",
                    }}
                >
                    The app failed to load. Please try again, or reload the page.
                </p>

                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
                    <button
                        type="button"
                        onClick={reset}
                        style={{
                            height: 42,
                            padding: "0 22px",
                            border: "1px solid #c29b68",
                            borderRadius: 8,
                            background: "#c29b68",
                            color: "#0f0d0b",
                            fontFamily: "inherit",
                            fontSize: 12,
                            fontWeight: 700,
                            letterSpacing: "0.04em",
                            cursor: "pointer",
                        }}
                    >
                        Try again
                    </button>

                    {/* A full document load is the right recovery when the root
                        layout itself has failed, so this is a hard navigation
                        rather than a client-side <Link>. */}
                    <button
                        type="button"
                        onClick={() => {
                            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                            window.location.href = "/anime";
                        }}
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            height: 42,
                            padding: "0 22px",
                            borderRadius: 8,
                            border: "1px solid #2e2720",
                            background: "#171411",
                            color: "#f5f0e8",
                            fontFamily: "inherit",
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: "pointer",
                        }}
                    >
                        Back to AnimeVerse
                    </button>
                </div>
            </body>
        </html>
    );
}
