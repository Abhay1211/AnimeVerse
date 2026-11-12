"use client";

import Image from "next/image";
import { useState } from "react";
import {
    getAnimePreview,
    type AnimePreviewData,
} from "../../lib/animePreview";

export {
    seedAnimePreview,
    getAnimePreview,
    type AnimePreviewData,
} from "../../lib/animePreview";

export type AnimeArchiveLoaderProps = {
    animeId?: string | null;
    title?: string | null;
    poster?: string | null;
    banner?: string | null;
};

export default function AnimeArchiveLoader({
    animeId,
    title: initialTitle,
    poster: initialPoster,
    banner: initialBanner,
}: AnimeArchiveLoaderProps) {
    const [prevAnimeId, setPrevAnimeId] = useState(animeId);
    const [preview, setPreview] = useState<AnimePreviewData | null>(() =>
        animeId ? getAnimePreview(animeId) : null
    );

    if (animeId !== prevAnimeId) {
        setPrevAnimeId(animeId);
        setPreview(animeId ? getAnimePreview(animeId) : null);
    }

    const displayTitle = initialTitle || preview?.title || null;
    const displayPoster = initialPoster || preview?.poster || null;
    const displayBanner = initialBanner || preview?.banner || null;

    return (
        <section
            className="anime-detail-skeleton min-h-screen w-full bg-[#0f0d0b] text-[#f5f0e8] pb-[calc(6rem+env(safe-area-inset-bottom,20px))] select-none"
            role="status"
            aria-live="polite"
            aria-busy="true"
            aria-label={`Preparing archive dossier${displayTitle ? ` for ${displayTitle}` : ""}`}
        >
            {/* Screen reader live announcement */}
            <span className="sr-only">
                {displayTitle
                    ? `Preparing archive dossier for ${displayTitle}. Retrieving anime details and metadata...`
                    : "Preparing your anime archive dossier. Retrieving details and metadata..."}
            </span>

            {/* 1. Hero Skeleton */}
            <div className="relative border-b border-[#2e2720] bg-[#171411] overflow-hidden pt-8 pb-12">
                {/* Optional atmospheric banner blur */}
                {displayBanner && (
                    <div
                        className="archive-loader-backdrop"
                        style={{
                            backgroundImage: `url("${displayBanner}")`,
                        }}
                        aria-hidden="true"
                    />
                )}

                <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 relative z-10">
                    <div className="flex flex-col md:flex-row gap-6 lg:gap-10 items-start">
                        {/* Poster Frame Skeleton (2:3 aspect ratio) */}
                        <div className="w-48 sm:w-56 md:w-64 lg:w-72 shrink-0 aspect-[2/3] rounded-xl border border-[#2e2720] bg-[#1e1a16] overflow-hidden relative shadow-2xl">
                            {displayPoster ? (
                                <Image
                                    src={displayPoster}
                                    alt={displayTitle || "Anime poster preview"}
                                    fill
                                    sizes="(min-width: 1024px) 288px, (min-width: 768px) 256px, 192px"
                                    className="object-cover"
                                    priority
                                />
                            ) : (
                                <>
                                    <div className="skeleton-shimmer absolute inset-0" />
                                    <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                                        <span className="font-mono text-[10px] tracking-widest text-[#6e665b] uppercase">
                                            ARCHIVE POSTER
                                        </span>
                                        <span className="h-1.5 w-1.5 rounded-full bg-[#c29b68] mt-2 animate-pulse" />
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Hero Info Column */}
                        <div className="flex-1 w-full space-y-4 pt-2">
                            {/* Eyebrow status pill */}
                            <div className="inline-flex items-center gap-2 rounded-md border border-[#2e2720] bg-[#1e1a16] px-3 py-1 font-mono text-[11px] text-[#a89f91]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#c29b68] animate-pulse" />
                                <span>ANIME ARCHIVE // DOSSIER PENDING</span>
                            </div>

                            {/* Title lines */}
                            {displayTitle ? (
                                <h1 className="font-sans text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[#f5f0e8] uppercase">
                                    {displayTitle}
                                </h1>
                            ) : (
                                <div className="space-y-2.5">
                                    <div className="h-8 sm:h-10 w-4/5 rounded bg-[#1e1a16] border border-[#2e2720] skeleton-shimmer" />
                                    <div className="h-5 sm:h-6 w-2/5 rounded bg-[#1e1a16] border border-[#2e2720]" />
                                </div>
                            )}

                            {/* Metadata chips */}
                            <div className="flex flex-wrap gap-2 pt-1">
                                <div className="h-6 w-16 rounded border border-[#2e2720] bg-[#1e1a16]" />
                                <div className="h-6 w-20 rounded border border-[#2e2720] bg-[#1e1a16]" />
                                <div className="h-6 w-14 rounded border border-[#2e2720] bg-[#1e1a16]" />
                                <div className="h-6 w-28 rounded border border-[#2e2720] bg-[#1e1a16]" />
                                <div className="h-6 w-16 rounded border border-[#2e2720] bg-[#1e1a16]" />
                            </div>

                            {/* Synopsis paragraph placeholder */}
                            <div className="space-y-2 pt-3 max-w-2xl">
                                <div className="h-3.5 w-full rounded bg-[#1e1a16]" />
                                <div className="h-3.5 w-11/12 rounded bg-[#1e1a16]" />
                                <div className="h-3.5 w-4/5 rounded bg-[#1e1a16]" />
                            </div>

                            {/* Action buttons placeholder */}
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
