"use client";

import React from "react";

/**
 * Single anime card skeleton matching <AnimeCard> dimensions and aspect ratio.
 */
export function AnimeCardSkeleton({ className = "" }: { className?: string }) {
    return (
        <div
            className={`anime-editorial-skeleton relative flex flex-col overflow-hidden rounded-lg border border-[#2e2720] bg-[#171411] transition-all select-none ${className}`.trim()}
            aria-hidden="true"
        >
            {/* Poster Frame (2:3 aspect ratio) */}
            <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#1e1a16]">
                <div className="skeleton-shimmer absolute inset-0" />
                {/* Score badge placeholder */}
                <div className="absolute top-2.5 right-2.5 h-5 w-9 rounded border border-[#2e2720] bg-[#171411]/80" />
                {/* Format pill placeholder */}
                <div className="absolute bottom-2.5 left-2.5 h-4 w-12 rounded border border-[#2e2720] bg-[#171411]/80" />
            </div>

            {/* Metadata Footer */}
            <div className="flex flex-col gap-1.5 p-3">
                <div className="h-3.5 w-4/5 rounded bg-[#2e2720]" />
                <div className="flex items-center justify-between pt-1">
                    <div className="h-2.5 w-1/3 rounded bg-[#25201b]" />
                    <div className="h-2.5 w-1/4 rounded bg-[#25201b]" />
                </div>
            </div>
        </div>
    );
}

/**
 * Row skeleton matching <AnimeRow> with title heading and horizontal carousel cards.
 */
export function AnimeRowSkeleton({
    title = "LOADING CATALOG ROW",
    count = 6,
}: {
    title?: string;
    count?: number;
}) {
    return (
        <section className="catalog-row" aria-hidden="true">
            <div className="row-heading">
                <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#c29b68] animate-pulse" />
                    <h2 className="row-title text-[#a89f91]">{title}</h2>
                </div>
                <div className="h-4 w-16 rounded bg-[#2e2720]" />
            </div>

            <div className="row-rail">
                <div className="row-scroller gap-3 sm:gap-4 overflow-hidden pointer-events-none">
                    {Array.from({ length: count }, (_, index) => (
                        <div
                            key={index}
                            className="w-[140px] sm:w-[170px] md:w-[190px] shrink-0"
                        >
                            <AnimeCardSkeleton />
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}

/**
 * Hero skeleton matching <AnimeHero> for the anime discovery home page.
 */
export function AnimeHeroSkeleton() {
    return (
        <section
            className="anime-hero relative min-h-[520px] sm:min-h-[580px] w-full overflow-hidden border-b border-[#2e2720] bg-[#0f0d0b] select-none"
            aria-label="Loading featured anime"
            role="status"
            aria-busy="true"
        >
            <span className="sr-only">Loading featured anime and hero spotlight...</span>

            {/* Subtle background glow */}
            <div className="absolute inset-0 bg-radial from-[#1e1a16]/40 via-[#0f0d0b]/80 to-[#0f0d0b]" />

            {/* Featured top counter */}
            <div className="anime-hero-counter anime-hero-counter-left" aria-hidden="true">
                FEATURED <span className="anime-hero-counter-sep">/</span> <span className="text-[#c29b68]">01</span>
            </div>

            <div className="relative z-10 mx-auto flex h-full max-w-[1440px] flex-col justify-end px-4 sm:px-8 lg:px-12 pb-16 pt-24">
                <div className="max-w-2xl space-y-4">
                    {/* Brand badge placeholder */}
                    <div className="inline-flex items-center gap-2 rounded-md border border-[#2e2720] bg-[#171411] px-3 py-1 font-mono text-[10px] text-[#a89f91]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#c29b68] animate-pulse" />
                        <span>ANIMEVERSE // FEATURED DOSSIER</span>
                    </div>

                    {/* Title lines placeholder */}
                    <div className="space-y-2">
                        <div className="h-8 sm:h-11 w-4/5 rounded bg-[#1e1a16] border border-[#2e2720] skeleton-shimmer" />
                        <div className="h-6 sm:h-9 w-3/5 rounded bg-[#1e1a16] border border-[#2e2720] skeleton-shimmer" />
                    </div>

                    {/* Metadata chips placeholder */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                        <div className="h-6 w-16 rounded border border-[#2e2720] bg-[#171411]" />
                        <div className="h-6 w-20 rounded border border-[#2e2720] bg-[#171411]" />
                        <div className="h-6 w-14 rounded border border-[#2e2720] bg-[#171411]" />
                        <div className="h-6 w-24 rounded border border-[#2e2720] bg-[#171411]" />
                    </div>

                    {/* Synopsis lines placeholder */}
                    <div className="space-y-2 pt-2 max-w-xl">
                        <div className="h-3.5 w-full rounded bg-[#171411]" />
                        <div className="h-3.5 w-5/6 rounded bg-[#171411]" />
                        <div className="h-3.5 w-2/3 rounded bg-[#171411]" />
                    </div>

                    {/* Action buttons placeholder */}
                    <div className="flex flex-wrap items-center gap-3 pt-4">
                        <div className="h-11 w-36 rounded-lg bg-[#c29b68]/30 border border-[#c29b68]/50 skeleton-shimmer" />
                        <div className="h-11 w-32 rounded-lg bg-[#171411] border border-[#2e2720]" />
                    </div>
                </div>
            </div>
        </section>
    );
}

/**
 * Comprehensive Anime Detail Skeleton for `/anime/[id]` following Requirement C:
 * - Dedicated anime-detail loading experience
 * - Editorial hero skeleton with poster placeholder, title lines, metadata chips, and action placeholders
 * - Tab navigation placeholders
 * - Overview content placeholders beneath
 */
export function AnimeDetailSkeleton() {
    return (
        <section
            className="anime-detail-skeleton min-h-screen w-full bg-[#0f0d0b] text-[#f5f0e8] pb-[calc(6rem+env(safe-area-inset-bottom,20px))] select-none"
            role="status"
            aria-live="polite"
            aria-busy="true"
            aria-label="Preparing anime dossier and details..."
        >
            <span className="sr-only">Preparing anime dossier and details. Please wait...</span>

            {/* 1. Hero Skeleton */}
            <div className="relative border-b border-[#2e2720] bg-[#171411] overflow-hidden pt-8 pb-12">
                <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
                    <div className="flex flex-col md:flex-row gap-6 lg:gap-10 items-start">
                        {/* Poster Frame Skeleton (2:3) */}
                        <div className="w-48 sm:w-56 md:w-64 lg:w-72 shrink-0 aspect-[2/3] rounded-xl border border-[#2e2720] bg-[#1e1a16] overflow-hidden relative shadow-2xl">
                            <div className="skeleton-shimmer absolute inset-0" />
                            <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                                <span className="font-mono text-[10px] tracking-widest text-[#6e665b] uppercase">ARCHIVE POSTER</span>
                                <span className="h-1.5 w-1.5 rounded-full bg-[#c29b68] mt-2 animate-pulse" />
                            </div>
                        </div>

                        {/* Hero Info Column */}
                        <div className="flex-1 w-full space-y-4 pt-2">
                            {/* Eyebrow index pill */}
                            <div className="inline-flex items-center gap-2 rounded-md border border-[#2e2720] bg-[#1e1a16] px-3 py-1 font-mono text-[11px] text-[#a89f91]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#c29b68] animate-pulse" />
                                <span>ANIME ARCHIVE // DOSSIER PENDING</span>
                            </div>

                            {/* Title lines */}
                            <div className="space-y-2.5">
                                <div className="h-8 sm:h-10 w-4/5 rounded bg-[#1e1a16] border border-[#2e2720] skeleton-shimmer" />
                                <div className="h-5 sm:h-6 w-2/5 rounded bg-[#1e1a16] border border-[#2e2720]" />
                            </div>

                            {/* Metadata chips */}
                            <div className="flex flex-wrap gap-2 pt-1">
                                <div className="h-6 w-16 rounded border border-[#2e2720] bg-[#1e1a16]" />
                                <div className="h-6 w-20 rounded border border-[#2e2720] bg-[#1e1a16]" />
                                <div className="h-6 w-14 rounded border border-[#2e2720] bg-[#1e1a16]" />
                                <div className="h-6 w-28 rounded border border-[#2e2720] bg-[#1e1a16]" />
                                <div className="h-6 w-16 rounded border border-[#2e2720] bg-[#1e1a16]" />
                            </div>

                            {/* Synopsis paragraph skeleton */}
                            <div className="space-y-2 pt-3 max-w-2xl">
                                <div className="h-3.5 w-full rounded bg-[#1e1a16]" />
                                <div className="h-3.5 w-11/12 rounded bg-[#1e1a16]" />
                                <div className="h-3.5 w-4/5 rounded bg-[#1e1a16]" />
                            </div>

                            {/* Action buttons skeleton */}
                            <div className="flex flex-wrap items-center gap-3 pt-4">
                                <div className="h-11 w-40 rounded-lg bg-[#c29b68]/30 border border-[#c29b68]/50 skeleton-shimmer" />
                                <div className="h-11 w-32 rounded-lg bg-[#1e1a16] border border-[#2e2720]" />
                                <div className="h-11 w-11 rounded-lg bg-[#1e1a16] border border-[#2e2720]" />
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* 2. Tab Navigation Skeleton */}
            <div className="border-b border-[#2e2720] bg-[#0f0d0b] sticky top-0 z-30">
                <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center gap-6 py-3 overflow-x-auto">
                        <div className="h-8 w-24 rounded border border-[#c29b68] bg-[#1e1a16] text-[#c29b68] flex items-center justify-center font-mono text-xs font-bold">
                            OVERVIEW
                        </div>
                        <div className="h-8 w-24 rounded border border-[#2e2720] bg-[#171411] text-[#a89f91] flex items-center justify-center font-mono text-xs">
                            EPISODES
                        </div>
                        <div className="h-8 w-32 rounded border border-[#2e2720] bg-[#171411] text-[#a89f91] flex items-center justify-center font-mono text-xs">
                            CHARACTERS
                        </div>
                        <div className="h-8 w-24 rounded border border-[#2e2720] bg-[#171411] text-[#a89f91] flex items-center justify-center font-mono text-xs">
                            DOSSIER
                        </div>
                    </div>
                </div>
            </div>

            {/* 3. Overview Content Placeholders */}
            <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 py-8 space-y-8">
                {/* Production dossier & synopsis container */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 rounded-xl border border-[#2e2720] bg-[#171411] p-6 space-y-4">
                        <div className="h-4 w-32 rounded bg-[#2e2720]" />
                        <div className="space-y-2">
                            <div className="h-3.5 w-full rounded bg-[#1e1a16]" />
                            <div className="h-3.5 w-11/12 rounded bg-[#1e1a16]" />
                            <div className="h-3.5 w-4/5 rounded bg-[#1e1a16]" />
                            <div className="h-3.5 w-2/3 rounded bg-[#1e1a16]" />
                        </div>
                    </div>
                    <div className="rounded-xl border border-[#2e2720] bg-[#171411] p-6 space-y-3">
                        <div className="h-4 w-28 rounded bg-[#2e2720]" />
                        <div className="h-3.5 w-full rounded bg-[#1e1a16]" />
                        <div className="h-3.5 w-4/5 rounded bg-[#1e1a16]" />
                        <div className="h-3.5 w-3/4 rounded bg-[#1e1a16]" />
                    </div>
                </div>

                {/* Next Installments / Episodes preview row skeleton */}
                <div className="rounded-xl border border-[#2e2720] bg-[#171411] p-6 space-y-4">
                    <div className="h-4 w-44 rounded bg-[#2e2720]" />
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                        {Array.from({ length: 6 }, (_, index) => (
                            <div key={index} className="aspect-[2/3] rounded-lg bg-[#1e1a16] border border-[#2e2720] skeleton-shimmer" />
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}

/**
 * Grid skeleton of anime card placeholders for Browse, Search, Genre.
 */
export function AnimeGridSkeleton({ count = 12 }: { count?: number }) {
    return (
        <div
            className="anime-browse-grid"
            role="status"
            aria-live="polite"
            aria-busy="true"
            aria-label="Loading anime items..."
        >
            <span className="sr-only">Loading anime items...</span>
            {Array.from({ length: count }, (_, index) => (
                <AnimeCardSkeleton key={index} />
            ))}
        </div>
    );
}

/**
 * Profile card skeleton matching Continue Watching (16:9) or Favorites/List (2:3).
 */
export function ProfileCardSkeleton({
    aspect = "video",
}: {
    aspect?: "video" | "poster";
}) {
    const isVideo = aspect === "video";
    return (
        <div
            className="relative flex flex-col overflow-hidden rounded-xl border border-[#2e2720] bg-[#171411] select-none"
            aria-hidden="true"
        >
            <div
                className={`relative w-full overflow-hidden bg-[#1e1a16] ${
                    isVideo ? "aspect-video" : "aspect-[2/3]"
                }`}
            >
                <div className="skeleton-shimmer absolute inset-0" />
                {isVideo && (
                    <div className="absolute bottom-0 inset-x-0 h-1 bg-[#2e2720]">
                        <div className="h-full w-1/3 bg-[#c29b68]/40" />
                    </div>
                )}
            </div>
            <div className="p-3.5 space-y-2">
                <div className="h-3.5 w-3/4 rounded bg-[#2e2720]" />
                <div className="flex items-center justify-between pt-1">
                    <div className="h-2.5 w-1/4 rounded bg-[#1e1a16]" />
                    <div className="h-2.5 w-1/3 rounded bg-[#1e1a16]" />
                </div>
            </div>
        </div>
    );
}

