"use client";

import type { ReactNode } from "react";

export type AnimeVerseLoaderVariant = "screen" | "contained" | "inline" | "player";

export interface AnimeVerseLoaderProps {
    /**
     * Primary display text (Manrope ExtraBold, uppercase).
     * Defaults to "LOADING ANIME" for screen/contained, "PREPARING STREAM" for player.
     */
    title?: string;
    /**
     * Contextual subtitle (Muted Sand #a89f91).
     * E.g. "Preparing your next discovery...", "Opening the anime archive..."
     */
    subtitle?: string;
    /**
     * Small archive metadata badge (JetBrains Mono).
     * Defaults to "ANIMEVERSE · THE ANIME ARCHIVE".
     */
    badge?: string;
    /**
     * Visual context variant.
     * - "screen": Full available viewport centered loader with navbar clearance.
     * - "contained": Centered within a card, section, or container.
     * - "inline": Compact spinner for buttons, search inputs, or chips.
     * - "player": 16:9 player surface loading state.
     */
    variant?: AnimeVerseLoaderVariant;
    /**
     * Size for inline variant ("sm" | "md" | "lg").
     */
    size?: "sm" | "md" | "lg";
    /**
     * Additional CSS class names.
     */
    className?: string;
    /**
     * Accessible screen-reader label for live regions.
     */
    ariaLabel?: string;
    /**
     * Optional custom children rendered beneath progress bar.
     */
    children?: ReactNode;
}

export function AnimeVerseLoader({
    title,
    subtitle,
    badge = "ANIMEVERSE · THE ANIME ARCHIVE",
    variant = "screen",
    size = "md",
    className = "",
    ariaLabel,
    children,
}: AnimeVerseLoaderProps) {
    const effectiveTitle =
        title ??
        (variant === "player" ? "PREPARING STREAM" : "LOADING ANIME");

    const effectiveSubtitle =
        subtitle ??
        (variant === "player"
            ? "Connecting to streaming provider..."
            : "Opening the anime archive...");

    const accessibleAnnouncement =
        ariaLabel ?? `${effectiveTitle}. ${effectiveSubtitle}`;

    // --- INLINE VARIANT ---
    if (variant === "inline") {
        const spinnerSize =
            size === "sm" ? "h-3.5 w-3.5" : size === "lg" ? "h-6 w-6" : "h-4 w-4";
        const textSize =
            size === "sm" ? "text-[10px]" : size === "lg" ? "text-sm" : "text-xs";

        return (
            <span
                role="status"
                aria-live="polite"
                aria-busy="true"
                className={`inline-flex items-center gap-2 font-mono ${textSize} text-[#c29b68] ${className}`.trim()}
            >
                <span
                    className={`inline-block ${spinnerSize} rounded-full border-2 border-[#2e2720] border-t-[#c29b68] animate-spin shrink-0`}
                    aria-hidden="true"
                />
                {title && <span className="tracking-wider">{title}</span>}
                <span className="sr-only">{accessibleAnnouncement}</span>
            </span>
        );
    }

    // --- PLAYER VARIANT ---
    if (variant === "player") {
        return (
            <div
                role="status"
                aria-live="polite"
                aria-busy="true"
                aria-label={accessibleAnnouncement}
                className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#0f0d0b] p-6 text-center select-none ${className}`.trim()}
            >
                {/* Screen reader notification */}
                <span className="sr-only">{accessibleAnnouncement}</span>

                {/* Subtle corner architectural crosses */}
                <span className="section-corner corner-tl opacity-40" aria-hidden="true">+</span>
                <span className="section-corner corner-tr opacity-40" aria-hidden="true">+</span>
                <span className="section-corner corner-bl opacity-40" aria-hidden="true">+</span>
                <span className="section-corner corner-br opacity-40" aria-hidden="true">+</span>

                {/* Animated bronze beacon play indicator */}
                <div className="relative mb-5 flex h-14 w-14 items-center justify-center" aria-hidden="true">
                    {/* Soft outer pulse ring */}
                    <span className="absolute inset-0 rounded-full border border-[#c29b68]/20 animate-ping opacity-30" />
                    {/* Middle frame */}
                    <span className="absolute inset-1.5 rounded-full border border-[#2e2720] bg-[#171411]" />
                    {/* Inner glowing bronze play glyph */}
                    <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-[#c29b68] text-[#0f0d0b] shadow-md shadow-[#c29b68]/20">
                        <svg
                            className="ml-0.5 h-3.5 w-3.5 fill-current"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                        >
                            <path d="M8 5v14l11-7z" />
                        </svg>
                    </span>
                </div>

                {/* Technical badge */}
                <div className="mb-2 inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#a89f91]" aria-hidden="true">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#c29b68] animate-pulse" />
                    <span>{badge}</span>
                </div>

                {/* Title */}
                <h2 className="font-sans text-lg sm:text-xl font-extrabold tracking-tight text-[#f5f0e8] uppercase">
                    {effectiveTitle}
                </h2>

                {/* Subtitle */}
                {effectiveSubtitle && (
                    <p className="mt-1 font-mono text-xs text-[#a89f91] max-w-sm leading-relaxed">
                        {effectiveSubtitle}
                    </p>
                )}

                {/* Indeterminate bronze progress bar */}
                <div className="archive-loader-progress-track mt-4" aria-hidden="true">
                    <div className="archive-loader-progress-bar" />
                </div>

                {children}
            </div>
        );
    }

    // --- SCREEN & CONTAINED VARIANTS ---
    const isScreen = variant === "screen";
    const containerClasses = isScreen
        ? "min-h-screen w-full flex flex-col items-center justify-center bg-[#0f0d0b] px-4 pt-10 pb-[calc(6rem+env(safe-area-inset-bottom,20px))] relative overflow-hidden select-none"
        : "w-full py-12 px-4 flex flex-col items-center justify-center bg-transparent relative select-none";

    return (
        <section
            role="status"
            aria-live="polite"
            aria-busy="true"
            aria-label={accessibleAnnouncement}
            className={`${containerClasses} ${className}`.trim()}
        >
            {/* Screen reader only announcement */}
            <span className="sr-only">{accessibleAnnouncement}</span>

            {/* Central Editorial Frame */}
            <div
                className="relative z-10 w-full max-w-[460px] rounded-xl border border-[#2e2720] bg-[#171411] px-6 py-8 sm:px-10 sm:py-10 text-center shadow-xl shadow-black/40"
                aria-hidden="true"
            >
                {/* Architectural Corner Crosses */}
                <span className="section-corner corner-tl" aria-hidden="true">+</span>
                <span className="section-corner corner-tr" aria-hidden="true">+</span>
                <span className="section-corner corner-bl" aria-hidden="true">+</span>
                <span className="section-corner corner-br" aria-hidden="true">+</span>

                {/* Editorial Brand Header */}
                <div className="mb-4 inline-flex items-center gap-2 font-mono text-[10px] sm:text-[11px] font-semibold tracking-[0.2em] text-[#a89f91] uppercase">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#c29b68] animate-pulse" />
                    <span>{badge}</span>
                </div>

                {/* Prominent Editorial Title (Manrope ExtraBold) */}
                <h1 className="font-sans text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-[#f5f0e8] uppercase leading-tight">
                    {effectiveTitle}
                </h1>

                {/* Editorial Subtitle */}
                {effectiveSubtitle && (
                    <p className="mt-2 font-mono text-xs sm:text-[13px] text-[#a89f91] leading-relaxed max-w-sm mx-auto">
                        {effectiveSubtitle}
                    </p>
                )}

                {/* Indeterminate Bronze Progress Track */}
                <div className="archive-loader-progress-track mx-auto mt-6" aria-hidden="true">
                    <div className="archive-loader-progress-bar" />
                </div>

                {/* Archive Status Details */}
                <div className="mt-6 flex items-center justify-center gap-2 font-mono text-[9px] sm:text-[10px] text-[#6e665b] uppercase tracking-widest">
                    <span>ARCHIVE STATUS</span>
                    <span>·</span>
                    <span className="text-[#c29b68] font-semibold">SYNCHRONIZING</span>
                </div>

                {children}
            </div>
        </section>
    );
}

export default AnimeVerseLoader;

