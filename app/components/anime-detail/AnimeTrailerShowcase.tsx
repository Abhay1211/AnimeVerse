"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Film, Maximize2, Play, X } from "lucide-react";
import type { LegitimateTrailer } from "../../lib/trailers";
import AnimeTrailerModal from "./AnimeTrailerModal";

export type AnimeTrailerShowcaseProps = {
    animeTitle: string;
    year: number | null;
    isMovie?: boolean;
    animeId?: string | number | null;
};

// Client-side cache to avoid redundant network requests across tab switches
const clientTrailerCache = new Map<string, LegitimateTrailer | null>();

export default function AnimeTrailerShowcase({
    animeTitle,
    year,
    isMovie = false,
    animeId = null,
}: AnimeTrailerShowcaseProps) {
    const cacheKey = `${animeId ?? ""}:${animeTitle}:${year ?? ""}:${isMovie ? "m" : "t"}`;

    const [prevCacheKey, setPrevCacheKey] = useState(cacheKey);
    const [trailer, setTrailer] = useState<LegitimateTrailer | null>(
        () => (clientTrailerCache.has(cacheKey) ? clientTrailerCache.get(cacheKey)! : null)
    );
    const [isPlaying, setIsPlaying] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [imgError, setImgError] = useState(false);
    const [playbackError, setPlaybackError] = useState(false);
    const videoRef = useRef<HTMLVideoElement>(null);

    // Synchronize cache changes during render when key changes
    if (cacheKey !== prevCacheKey) {
        setPrevCacheKey(cacheKey);
        setTrailer(clientTrailerCache.has(cacheKey) ? clientTrailerCache.get(cacheKey)! : null);
        setIsPlaying(false);
        setIsModalOpen(false);
        setImgError(false);
        setPlaybackError(false);
    }

    useEffect(() => {
        if (!animeTitle) return;

        // If already cached, avoid duplicate network request
        if (clientTrailerCache.has(cacheKey)) {
            return;
        }

        const controller = new AbortController();
        let isCurrent = true;

        const loadTrailer = async () => {
            try {
                const params = new URLSearchParams({
                    title: animeTitle,
                });
                if (year) params.set("year", String(year));
                if (isMovie) params.set("isMovie", "true");
                if (animeId) params.set("id", String(animeId));

                const response = await fetch(`/api/anime/trailer?${params.toString()}`, {
                    signal: controller.signal,
                });

                if (!response.ok) {
                    if (isCurrent) {
                        clientTrailerCache.set(cacheKey, null);
                        setTrailer(null);
                    }
                    return;
                }

                const data: { trailer?: LegitimateTrailer | null } = await response.json();
                const legitimateTrailer = data.trailer ?? null;

                if (isCurrent) {
                    clientTrailerCache.set(cacheKey, legitimateTrailer);
                    setTrailer(legitimateTrailer);
                }
            } catch (err: unknown) {
                if (err instanceof Error && err.name === "AbortError") {
                    return;
                }
                if (isCurrent) {
                    clientTrailerCache.set(cacheKey, null);
                    setTrailer(null);
                }
            }
        };

        loadTrailer();

        return () => {
            isCurrent = false;
            controller.abort();
        };
    }, [animeTitle, year, isMovie, animeId, cacheKey]);

    // Handle Escape key to stop inline playback
    useEffect(() => {
        if (!isPlaying) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setIsPlaying(false);
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isPlaying]);

    // Cleanup video element when stopping inline playback
    useEffect(() => {
        if (!isPlaying && videoRef.current) {
            videoRef.current.pause();
            videoRef.current.src = "";
        }
    }, [isPlaying]);

    // If no legitimate non-YouTube trailer exists, render absolutely nothing
    if (!trailer || (!trailer.videoUrl && !trailer.embedUrl)) {
        return null;
    }

    const hasCustomThumbnail = trailer.thumbnailUrl && !imgError;

    return (
        <div
            className="anime-hero-trailer-card group relative w-full aspect-video rounded-xl sm:rounded-2xl overflow-hidden border border-[#2e2720] bg-[#171411] shadow-2xl transition-all duration-300 hover:border-[#c29b68]/50"
            aria-label={`Official Trailer: ${trailer.title}`}
        >
            {isPlaying ? (
                /* INLINE PLAYER (VIMEO OR NATIVE VIDEO) */
                <div className="relative w-full h-full bg-black">
                    {trailer.playbackType === "native-video" ? (
                        <video
                            ref={videoRef}
                            src={trailer.videoUrl ?? undefined}
                            controls
                            autoPlay
                            playsInline
                            preload="metadata"
                            poster={trailer.thumbnailUrl ?? undefined}
                            className="w-full h-full object-contain bg-black"
                            onError={() => {
                                setIsPlaying(false);
                                setPlaybackError(true);
                            }}
                        />
                    ) : (
                        <iframe
                            src={trailer.embedUrl ?? undefined}
                            title={trailer.title || "Trailer"}
                            sandbox="allow-scripts allow-same-origin allow-presentation"
                            allow="autoplay; fullscreen; picture-in-picture"
                            allowFullScreen
                            className="w-full h-full border-0"
                        />
                    )}

                    {/* Inline Player Control Bar */}
                    <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5 opacity-90 hover:opacity-100 transition-opacity">
                        <button
                            type="button"
                            onClick={() => setIsModalOpen(true)}
                            aria-label="Expand trailer to theater modal"
                            title="Expand theater view"
                            className="p-1.5 rounded-lg border border-[#2e2720] bg-[#171411]/90 text-[#a89f91] hover:text-[#f5f0e8] hover:border-[#c29b68]/50 hover:bg-[#1e1a16] transition cursor-pointer"
                        >
                            <Maximize2 size={13} aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsPlaying(false)}
                            aria-label="Close inline trailer"
                            title="Close trailer"
                            className="p-1.5 rounded-lg border border-[#2e2720] bg-[#171411]/90 text-[#a89f91] hover:text-[#f5f0e8] hover:border-[#c29b68]/50 hover:bg-[#1e1a16] transition cursor-pointer"
                        >
                            <X size={14} aria-hidden="true" />
                        </button>
                    </div>
                </div>
            ) : (
                /* CINEMATIC PREVIEW CARD */
                <div
                    className="relative w-full h-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c29b68]"
                    data-testid="hero-trailer-play-btn"
                    onClick={() => {
                        setPlaybackError(false);
                        setIsPlaying(true);
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={`Play trailer: ${trailer.title}`}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setPlaybackError(false);
                            setIsPlaying(true);
                        }
                    }}
                >
                    {/* Legitimate Provider Thumbnail Artwork */}
                    {hasCustomThumbnail ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                            src={trailer.thumbnailUrl!}
                            alt={trailer.title || "Trailer Preview"}
                            onError={() => setImgError(true)}
                            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                        />
                    ) : (
                        <div className="w-full h-full bg-gradient-to-br from-[#1e1a16] to-[#0f0d0b] flex items-center justify-center">
                            <Film size={36} className="text-[#6e665b] opacity-40" aria-hidden="true" />
                        </div>
                    )}

                    {/* Editorial Dark Gradients */}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f0d0b] via-[#0f0d0b]/40 to-transparent pointer-events-none" />
                    <div className="absolute inset-0 bg-black/25 group-hover:bg-black/10 transition-colors pointer-events-none" />

                    {/* Top Badges Row */}
                    <div className="absolute top-3 inset-x-3 flex items-center justify-between pointer-events-none">
                        <div className="flex items-center gap-1.5 rounded-md border border-[#c29b68]/40 bg-[#1e1a16]/95 px-2 py-0.5 shadow-md backdrop-blur-xs">
                            <Film size={11} className="text-[#c29b68]" aria-hidden="true" />
                            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#c29b68]">
                                Trailer
                            </span>
                        </div>

                        <span className="font-mono text-[10px] font-semibold text-[#a89f91] bg-[#171411]/90 border border-[#2e2720] px-2 py-0.5 rounded shadow-sm uppercase tracking-wider">
                            {trailer.provider === "vimeo" ? "Vimeo" : "Official Source"}
                        </span>
                    </div>

                    {/* Playback Error Notice */}
                    {playbackError && (
                        <div className="absolute top-11 inset-x-3 z-30 flex items-center justify-between rounded-lg border border-amber-600/40 bg-[#1e1a16]/95 px-2.5 py-1.5 shadow-lg backdrop-blur-xs text-[11px] font-mono text-amber-200">
                            <div className="flex items-center gap-1.5">
                                <AlertCircle size={13} className="text-amber-400 shrink-0" />
                                <span>Playback unavailable for this source.</span>
                            </div>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setPlaybackError(false);
                                }}
                                className="text-amber-400 hover:text-white ml-2 cursor-pointer"
                                aria-label="Dismiss message"
                            >
                                <X size={12} />
                            </button>
                        </div>
                    )}

                    {/* Centered Large Bronze Play Button */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center bg-[#171411]/90 border border-[#c29b68]/50 text-[#c29b68] shadow-2xl backdrop-blur-xs transition-all duration-300 group-hover:scale-110 group-hover:border-[#c29b68] group-hover:bg-[#1e1a16] group-hover:text-[#f5f0e8] group-hover:shadow-[0_0_26px_rgba(194,155,104,0.45)]">
                            <Play
                                size={24}
                                fill="currentColor"
                                className="ml-1 sm:size-7"
                                aria-hidden="true"
                            />
                        </div>
                    </div>

                    {/* Bottom Metadata Overlay */}
                    <div className="absolute bottom-0 inset-x-0 p-3 sm:p-4 flex flex-col gap-1 pointer-events-none">
                        <div className="flex items-end justify-between gap-3">
                            <div className="min-w-0">
                                <h2 className="font-sans text-xs sm:text-sm font-bold text-[#f5f0e8] line-clamp-1 drop-shadow-md">
                                    {trailer.title}
                                </h2>
                                <p className="font-mono text-[10px] text-[#a89f91] truncate">
                                    {trailer.sourceAttribution}
                                </p>
                            </div>

                            <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono text-[#c29b68] shrink-0 group-hover:translate-x-0.5 transition-transform">
                                <Play size={10} fill="currentColor" aria-hidden="true" />
                                <span>Play</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Optional Fullscreen Modal View */}
            {isModalOpen && (
                <AnimeTrailerModal
                    trailer={trailer}
                    onClose={() => setIsModalOpen(false)}
                />
            )}
        </div>
    );
}
