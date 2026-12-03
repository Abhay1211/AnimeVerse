"use client";

import Image from "next/image";
import { useMemo, useSyncExternalStore } from "react";
import { getAnimePreview } from "../../lib/animePreview";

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

const emptySubscribe = () => () => {};

export default function AnimeArchiveLoader({
    animeId,
    title: initialTitle,
    poster: initialPoster,
    banner: initialBanner,
}: AnimeArchiveLoaderProps) {
    // Defer sessionStorage preview lookup until after hydration so SSR and the
    // client's initial hydration pass emit identical deterministic markup.
    const hasHydrated = useSyncExternalStore(
        emptySubscribe,
        () => true,
        () => false
    );

    const preview = useMemo(
        () => (hasHydrated && animeId ? getAnimePreview(animeId) : null),
        [hasHydrated, animeId]
    );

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

            {/* 1. Hero Skeleton aligned with Phase 5A Cinematic Stage */}
            <div className="relative border-b border-[#231e19] bg-[#0f0d0b] overflow-hidden pt-[104px] pb-6 md:pt-[88px] md:pb-8 lg:pt-[96px] lg:pb-9 xl:pt-[104px] xl:pb-[42px] md:min-h-[460px] lg:min-h-[520px] xl:min-h-[clamp(540px,64vh,680px)] flex items-end">
                {/* Atmospheric backdrop blur when preview banner exists */}
                {displayBanner && (
                    <div
                        className="archive-loader-backdrop"
                        style={{
                            backgroundImage: `url("${displayBanner}")`,
                        }}
                        aria-hidden="true"
                    />
                )}
                <div
                    className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-[#0f0d0b] via-[#0f0d0b]/75 to-[#0f0d0b]/25"
                    aria-hidden="true"
                />

                <div className="mx-auto w-full max-w-[1440px] px-4 md:px-6 relative z-10">
                    <div className="grid grid-cols-[112px_minmax(0,1fr)] md:grid-cols-[188px_minmax(0,1fr)] lg:grid-cols-[212px_minmax(0,1fr)] xl:grid-cols-[228px_minmax(0,1fr)] 2xl:grid-cols-[244px_minmax(0,1fr)] gap-3.5 md:gap-8 xl:gap-9 items-end">
                        {/* Poster Frame Skeleton (3:4 aspect ratio matching detail hero) */}
                        <div className="w-[112px] md:w-[188px] lg:w-[212px] xl:w-[228px] 2xl:w-[244px] shrink-0 aspect-[3/4] rounded-[10px] md:rounded-xl border border-[#2e2720] bg-[#171411] overflow-hidden relative">
                            {displayPoster ? (
                                <Image
                                    src={displayPoster}
                                    alt={displayTitle || "Anime poster preview"}
                                    fill
                                    sizes="(min-width: 1536px) 244px, (min-width: 1280px) 228px, (min-width: 1024px) 212px, (min-width: 768px) 188px, 112px"
                                    className="object-cover"
                                    priority
                                />
                            ) : (
                                <>
                                    <div className="skeleton-shimmer absolute inset-0" />
                                    <div className="absolute inset-0 flex flex-col items-center justify-center p-3 text-center">
                                        <span className="font-mono text-[9px] tracking-widest text-[#6e665b] uppercase">
                                            ARCHIVE POSTER
                                        </span>
                                        <span className="h-1.5 w-1.5 rounded-full bg-[#c29b68] mt-2 animate-pulse" />
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Mobile Ledger / Desktop Identity Column */}
                        <div className="contents md:flex md:flex-col md:items-start md:gap-3.5 md:max-w-[700px] min-w-0">
                            {/* Eyebrow + Metadata Ledger Placeholder */}
                            <div className="flex flex-col items-start gap-2 min-w-0">
                                <div className="inline-flex items-center gap-2 rounded border border-[#2e2720] bg-[#171411] px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-[#a89f91]">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[#c29b68] animate-pulse" />
                                    <span>ARCHIVE // LOADING</span>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <div className="h-[27px] w-16 rounded border border-[#c29b68]/40 bg-[#c29b68]/10" />
                                    <div className="h-[27px] w-20 rounded border border-[#2e2720] bg-[#171411]" />
                                    <div className="h-5 w-36 rounded bg-[#1e1a16] self-center hidden sm:block" />
                                </div>
                            </div>

                            {/* Title / Logo lines */}
                            <div className="col-span-full md:col-auto w-full space-y-2.5">
                                {displayTitle ? (
                                    <h1 className="font-sans text-2xl md:text-3xl xl:text-5xl font-extrabold tracking-tight text-[#f5f0e8] leading-[1.14]">
                                        {displayTitle}
                                    </h1>
                                ) : (
                                    <>
                                        <div className="h-8 sm:h-11 w-4/5 max-w-md rounded bg-[#1e1a16] border border-[#2e2720] skeleton-shimmer" />
                                        <div className="h-4 w-40 rounded bg-[#171411] border border-[#231e19]" />
                                    </>
                                )}
                                <div className="flex flex-wrap gap-3 pt-0.5">
                                    <div className="h-3.5 w-14 rounded bg-[#171411]" />
                                    <div className="h-3.5 w-16 rounded bg-[#171411]" />
                                    <div className="h-3.5 w-12 rounded bg-[#171411]" />
                                </div>
                            </div>

                            {/* Action buttons placeholder */}
                            <div className="col-span-full md:col-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1 w-full md:w-auto">
                                <div className="h-12 sm:h-[46px] w-full sm:w-48 rounded-md bg-[#c29b68]/30 border border-[#c29b68]/50 skeleton-shimmer" />
                                <div className="flex gap-2.5 w-full sm:w-auto">
                                    <div className="h-11 sm:h-[46px] flex-1 sm:w-36 rounded-md bg-[#171411] border border-[#2e2720]" />
                                    <div className="h-11 sm:h-[46px] flex-1 sm:w-28 rounded-md bg-[#171411] border border-[#2e2720]" />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* 2. Tab Navigation Skeleton */}
            <div className="border-b border-[#231e19] bg-[#0f0d0b]/95 sticky top-[60px] z-20">
                <div className="mx-auto w-full max-w-[1440px] px-4 md:px-6 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1 p-1 rounded-full border border-[#2e2720] bg-[#171411] overflow-x-auto">
                        <div className="h-8 w-24 rounded-full bg-[#c29b68] text-[#0f0d0b] flex items-center justify-center font-mono text-xs font-bold">
                            Overview
                        </div>
                        <div className="h-8 w-24 rounded-full text-[#a89f91] flex items-center justify-center font-mono text-xs">
                            Episodes
                        </div>
                        <div className="h-8 w-32 rounded-full text-[#a89f91] flex items-center justify-center font-mono text-xs">
                            Characters
                        </div>
                        <div className="h-8 w-20 rounded-full text-[#a89f91] flex items-center justify-center font-mono text-xs">
                            Archive
                        </div>
                    </div>
                    <div className="hidden sm:block h-8 w-20 rounded-full border border-[#2e2720] bg-[#171411]" />
                </div>
            </div>

            {/* 3. Overview Content Placeholders */}
            <div className="mx-auto w-full max-w-[1440px] px-4 md:px-6 py-8">
                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px] gap-8 lg:gap-10">
                    <div className="space-y-7">
                        {/* Synopsis placeholder */}
                        <div className="rounded-xl border border-[#2e2720] bg-[#171411] p-6 sm:p-8 space-y-4">
                            <div className="space-y-1.5">
                                <div className="h-2.5 w-20 rounded bg-[#c29b68]/40" />
                                <div className="h-5 w-28 rounded bg-[#2e2720]" />
                            </div>
                            <div className="space-y-2.5 max-w-[66ch]">
                                <div className="h-4 w-full rounded bg-[#1e1a16]" />
                                <div className="h-4 w-11/12 rounded bg-[#1e1a16]" />
                                <div className="h-4 w-4/5 rounded bg-[#1e1a16]" />
                                <div className="h-4 w-3/4 rounded bg-[#1e1a16]" />
                            </div>
                        </div>

                        {/* Next Seasons placeholder */}
                        <div className="rounded-xl border border-[#2e2720] bg-[#171411] p-5 sm:p-6 space-y-4">
                            <div className="space-y-1.5">
                                <div className="h-2.5 w-36 rounded bg-[#c29b68]/40" />
                                <div className="h-5 w-52 rounded bg-[#2e2720]" />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                {Array.from({ length: 2 }, (_, index) => (
                                    <div
                                        key={index}
                                        className="flex items-center gap-4 rounded-[10px] border border-[#2e2720] bg-[#1e1a16] p-3.5"
                                    >
                                        <div className="w-[80px] h-[112px] shrink-0 rounded-md bg-[#171411] border border-[#2e2720] skeleton-shimmer" />
                                        <div className="flex-1 space-y-2.5">
                                            <div className="h-3 w-20 rounded bg-[#c29b68]/30" />
                                            <div className="h-4 w-4/5 rounded bg-[#2e2720]" />
                                            <div className="h-3 w-24 rounded bg-[#171411]" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Sidebar dossier placeholder */}
                    <div className="rounded-xl border border-[#2e2720] bg-[#171411] p-5 space-y-3 h-fit">
                        <div className="h-4 w-36 rounded bg-[#2e2720]" />
                        <div className="h-3.5 w-full rounded bg-[#1e1a16]" />
                        <div className="h-3.5 w-4/5 rounded bg-[#1e1a16]" />
                        <div className="h-3.5 w-3/4 rounded bg-[#1e1a16]" />
                        <div className="h-3.5 w-5/6 rounded bg-[#1e1a16]" />
                    </div>
                </div>
            </div>
        </section>
    );
}
