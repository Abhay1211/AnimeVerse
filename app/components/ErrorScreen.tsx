"use client";

import Link from "next/link";
import { RotateCw } from "lucide-react";

/**
 * Shared presentational shell for the App Router `error.tsx` boundaries.
 *
 * Kept dependency-free of the error objects themselves — each boundary logs
 * its own error and passes a `reset` handler here. Styling follows the
 * existing AnimeVerse dark / JetBrains Mono language (same tokens the watch
 * page and auth screens use).
 */
export default function ErrorScreen({
    title = "Something went wrong",
    message = "An unexpected error interrupted this page. You can try again, or head back.",
    onRetry,
    homeHref = "/anime",
    homeLabel = "Back to AnimeVerse",
    secondaryHref,
    secondaryLabel,
}: {
    title?: string;
    message?: string;
    onRetry?: () => void;
    homeHref?: string;
    homeLabel?: string;
    secondaryHref?: string;
    secondaryLabel?: string;
}) {
    return (
        <main className="relative flex min-h-screen flex-col items-center justify-center bg-[#030712] px-6 py-16 text-center text-white overflow-hidden">
            {/* Ambient cyan backdrop glow */}
            <div
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_20%,rgba(0,242,254,0.08),transparent_60%)]"
                aria-hidden="true"
            />

            <div className="relative z-10 w-full max-w-sm rounded-2xl border border-cyan-400/20 bg-[#060913]/90 p-8 backdrop-blur-xl shadow-[0_20px_60px_rgba(0,0,0,0.85),0_0_30px_rgba(6,182,212,0.12)]">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.24em] text-cyan-400 [text-shadow:0_0_12px_rgba(6,182,212,0.5)]">
                    {"/// ERROR"}
                </p>

                <h1 className="mt-4 font-mono text-xl font-bold tracking-tight text-white">
                    {title}
                </h1>

                <p className="mt-3 font-mono text-[12px] leading-relaxed text-white/50">
                    {message}
                </p>

                <div className="mt-7 flex flex-col items-stretch gap-2.5">
                    {onRetry && (
                        <button
                            type="button"
                            onClick={onRetry}
                            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white font-mono text-xs font-bold tracking-wide text-black shadow-[0_0_24px_rgba(79,216,255,0.35)] transition hover:bg-cyan-50 hover:shadow-[0_0_32px_rgba(79,216,255,0.55)] active:scale-[0.99] cursor-pointer"
                        >
                            <RotateCw className="h-4 w-4" />
                            Try again
                        </button>
                    )}

                    {secondaryHref && secondaryLabel && (
                        <Link
                            href={secondaryHref}
                            className="inline-flex h-11 items-center justify-center rounded-xl border border-white/15 bg-white/[0.03] font-mono text-xs font-medium text-white/75 transition hover:border-cyan-400/40 hover:text-cyan-300"
                        >
                            {secondaryLabel}
                        </Link>
                    )}

                    <Link
                        href={homeHref}
                        className="inline-flex h-11 items-center justify-center rounded-xl border border-white/15 bg-white/[0.03] font-mono text-xs font-medium text-white/75 transition hover:border-cyan-400/40 hover:text-cyan-300"
                    >
                        {homeLabel}
                    </Link>
                </div>
            </div>
        </main>
    );
}
