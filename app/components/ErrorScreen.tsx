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
        <main className="relative flex min-h-screen flex-col items-center justify-center bg-[#0f0d0b] px-6 py-16 text-center text-[#f5f0e8] overflow-hidden">
            <div className="relative z-10 w-full max-w-sm rounded-xl border border-[#2e2720] bg-[#171411] p-8">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.24em] text-[#c29b68]">
                    ERROR
                </p>

                <h1 className="mt-4 font-mono text-xl font-bold tracking-tight text-[#f5f0e8]">
                    {title}
                </h1>

                <p className="mt-3 font-mono text-[12px] leading-relaxed text-[#a89f91]">
                    {message}
                </p>

                <div className="mt-7 flex flex-col items-stretch gap-2.5">
                    {onRetry && (
                        <button
                            type="button"
                            onClick={onRetry}
                            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#c29b68] font-mono text-xs font-semibold tracking-wide text-[#0f0d0b] transition hover:bg-[#d4a373] active:scale-[0.99] cursor-pointer"
                        >
                            <RotateCw className="h-4 w-4" />
                            Try again
                        </button>
                    )}

                    {secondaryHref && secondaryLabel && (
                        <Link
                            href={secondaryHref}
                            className="inline-flex h-11 items-center justify-center rounded-xl border border-[#2e2720] bg-[#1e1a16] font-mono text-xs font-medium text-[#a89f91] transition hover:border-[#6e665b] hover:text-[#f5f0e8]"
                        >
                            {secondaryLabel}
                        </Link>
                    )}

                    <Link
                        href={homeHref}
                        className="inline-flex h-11 items-center justify-center rounded-xl border border-[#2e2720] bg-[#1e1a16] font-mono text-xs font-medium text-[#a89f91] transition hover:border-[#6e665b] hover:text-[#f5f0e8]"
                    >
                        {homeLabel}
                    </Link>
                </div>
            </div>
        </main>
    );
}
