"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Film, X } from "lucide-react";
import type { LegitimateTrailer } from "../../lib/trailers";

export type AnimeTrailerModalProps = {
    trailer: LegitimateTrailer | null;
    onClose: () => void;
};

const emptySubscribe = () => () => {};

export default function AnimeTrailerModal({
    trailer,
    onClose,
}: AnimeTrailerModalProps) {
    const isMounted = useSyncExternalStore(
        emptySubscribe,
        () => true,
        () => false
    );
    const [videoError, setVideoError] = useState(false);
    const videoRef = useRef<HTMLVideoElement>(null);

    // Close modal on Escape key press
    useEffect(() => {
        if (!trailer) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.preventDefault();
                onClose();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [trailer, onClose]);

    // Prevent background scrolling while modal is open
    useEffect(() => {
        if (!trailer) return;

        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        return () => {
            document.body.style.overflow = originalOverflow;
        };
    }, [trailer]);

    // Stop video playback cleanly on unmount
    useEffect(() => {
        const vid = videoRef.current;
        return () => {
            if (vid) {
                vid.pause();
                vid.src = "";
            }
        };
    }, []);

    if (!isMounted || !trailer) return null;

    const modalContent = (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 md:p-10 bg-black/85 backdrop-blur-sm transition-opacity duration-200"
            role="dialog"
            aria-modal="true"
            aria-label={trailer.title || "Anime Trailer"}
            onClick={(e) => {
                if (e.target === e.currentTarget) {
                    onClose();
                }
            }}
        >
            <div className="relative w-full max-w-5xl flex flex-col gap-2">
                {/* Header bar with title and close button */}
                <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2 overflow-hidden pr-3">
                        <div className="flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider rounded border border-[#c29b68]/40 bg-[#1e1a16] text-[#c29b68] shrink-0">
                            <Film size={11} aria-hidden="true" />
                            <span>{trailer.type || "Trailer"}</span>
                        </div>
                        <h3 className="text-sm sm:text-base font-semibold text-[#f5f0e8] truncate">
                            {trailer.title}
                        </h3>
                        <span className="hidden sm:inline-block text-[11px] font-mono text-[#a89f91] px-2 py-0.5 rounded border border-[#2e2720] bg-[#171411]">
                            {trailer.sourceAttribution}
                        </span>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close trailer"
                        className="p-1.5 rounded-lg border border-[#2e2720] bg-[#171411]/90 text-[#a89f91] hover:text-[#f5f0e8] hover:border-[#c29b68]/50 hover:bg-[#1e1a16] transition-colors focus:outline-none focus:ring-1 focus:ring-[#c29b68] cursor-pointer"
                    >
                        <X size={18} aria-hidden="true" />
                    </button>
                </div>

                {/* 16:9 Video Frame */}
                <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-[#2e2720] bg-black shadow-2xl">
                    {videoError ? (
                        /* Editorial Restrained Error State (No Black Screen) */
                        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#171411]">
                            <div className="w-12 h-12 rounded-full border border-amber-500/40 bg-amber-500/10 flex items-center justify-center text-amber-400 mb-3">
                                <AlertCircle size={22} aria-hidden="true" />
                            </div>
                            <h4 className="font-mono text-sm font-bold text-[#f5f0e8] mb-1">
                                Playback Unavailable
                            </h4>
                            <p className="font-mono text-xs text-[#a89f91] max-w-md mb-5 leading-relaxed">
                                The media stream for this trailer could not be loaded or is not supported by your browser environment.
                            </p>
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 rounded-lg border border-[#2e2720] bg-[#1e1a16] text-xs font-mono font-medium text-[#c29b68] hover:text-[#f5f0e8] hover:border-[#c29b68]/50 hover:bg-[#25201b] transition cursor-pointer"
                            >
                                Close Theater
                            </button>
                        </div>
                    ) : trailer.playbackType === "native-video" ? (
                        <video
                            ref={videoRef}
                            src={trailer.videoUrl ?? undefined}
                            controls
                            autoPlay
                            playsInline
                            preload="metadata"
                            poster={trailer.thumbnailUrl ?? undefined}
                            className="w-full h-full object-contain bg-black"
                            onError={() => setVideoError(true)}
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
                </div>
            </div>
        </div>
    );

    return createPortal(modalContent, document.body);
}
