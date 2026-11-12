"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { ExternalLink, ShieldCheck, X } from "lucide-react";

const STORAGE_KEY = "animeverse_floating_safety_dismissed_v2";
const DISMISS_EVENT = "animeverse_floating_safety_dismissed_update";

function subscribe(callback: () => void) {
    if (typeof window === "undefined") return () => {};
    window.addEventListener("storage", callback);
    window.addEventListener(DISMISS_EVENT, callback);
    return () => {
        window.removeEventListener("storage", callback);
        window.removeEventListener(DISMISS_EVENT, callback);
    };
}

function getSnapshot(): boolean {
    if (typeof window === "undefined") return true;
    try {
        return window.localStorage.getItem(STORAGE_KEY) === "true";
    } catch {
        return false;
    }
}

function getServerSnapshot(): boolean {
    return true; // Hidden during SSR to avoid hydration mismatch
}

export default function StreamingSafetyNotice() {
    const isDismissedFromStorage = useSyncExternalStore(
        subscribe,
        getSnapshot,
        getServerSnapshot
    );

    const [inMemoryDismissed, setInMemoryDismissed] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    const handleDismissPermanent = useCallback(() => {
        setInMemoryDismissed(true);
        setIsOpen(false);
        try {
            window.localStorage.setItem(STORAGE_KEY, "true");
            window.dispatchEvent(new Event(DISMISS_EVENT));
        } catch {
            // Memory state handles dismissal if localStorage is blocked
        }
    }, []);

    // Close when clicking outside
    useEffect(() => {
        if (!isOpen) return;

        const handleClickOutside = (event: MouseEvent | TouchEvent) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                setIsOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setIsOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("touchstart", handleClickOutside);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("touchstart", handleClickOutside);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen]);

    if (isDismissedFromStorage || inMemoryDismissed) {
        return null;
    }

    return (
        <aside
            ref={containerRef}
            aria-label="Streaming ad protection notice"
            className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] right-4 sm:right-6 z-40 select-none"
        >
            {/* Expanded Popover Card */}
            {isOpen && (
                <div
                    role="dialog"
                    aria-modal="false"
                    aria-label="Ad protection and streaming safety recommendations"
                    className="absolute bottom-full right-0 mb-3 w-[min(calc(100vw-2rem),390px)] overflow-hidden rounded-2xl border border-[#2e2720] bg-[#171411] shadow-2xl shadow-black/80 backdrop-blur-xl animate-in fade-in slide-in-from-bottom-2 duration-200"
                >
                    {/* Top Bronze Accent Line */}
                    <div
                        className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#c29b68] to-transparent"
                        aria-hidden="true"
                    />

                    {/* Popover Header */}
                    <div className="flex items-start justify-between gap-3 p-4 pb-3 border-b border-[#2e2720]/80">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#2e2720] bg-[#1e1a16] text-[#c29b68]">
                                <ShieldCheck size={18} />
                            </div>
                            <div className="min-w-0">
                                <h3 className="font-sans text-sm font-bold text-[#f5f0e8] leading-tight truncate">
                                    A quick safety tip
                                </h3>
                                <p className="font-mono text-[10px] font-semibold text-[#c29b68] uppercase tracking-wider">
                                    Ad Protection & Safety
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => setIsOpen(false)}
                            aria-label="Close safety popover"
                            title="Close"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#2e2720] bg-[#1e1a16] text-[#a89f91] transition hover:border-[#6e665b] hover:bg-[#2e2720] hover:text-[#f5f0e8] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#c29b68] cursor-pointer"
                        >
                            <X size={14} aria-hidden="true" />
                        </button>
                    </div>

                    {/* Popover Content */}
                    <div className="p-4 space-y-3.5">
                        <p className="font-sans text-xs text-[#a89f91] leading-relaxed">
                            External streaming providers may display unwanted pop-ups or redirects. Consider using a reputable ad blocker and keeping your browser protection enabled.
                        </p>

                        {/* Recommended Protection Cards */}
                        <div className="space-y-2.5">
                            {/* Brave Browser Card */}
                            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#2e2720] bg-[#1e1a16] p-3 transition hover:border-[#c29b68]/40">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#2e2720] bg-[#141210] p-1.5 overflow-hidden">
                                        <Image
                                            src="/images/brave-browser.svg"
                                            alt="Brave Browser"
                                            width={32}
                                            height={32}
                                            className="h-full w-full object-contain"
                                            unoptimized
                                        />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="font-sans text-xs font-bold text-[#f5f0e8] truncate">
                                            Brave Browser
                                        </div>
                                        <div className="font-mono text-[10px] text-[#a89f91] truncate">
                                            Built-in Shields & ad blocking
                                        </div>
                                    </div>
                                </div>
                                <a
                                    href="https://brave.com/"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label="Visit official Brave browser website"
                                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#2e2720] bg-[#171411] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#c29b68] hover:border-[#c29b68] hover:bg-[#2e2720] hover:text-[#f5f0e8] transition focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#c29b68]"
                                >
                                    <span>Visit</span>
                                    <ExternalLink size={11} aria-hidden="true" />
                                </a>
                            </div>

                            {/* uBlock Origin Card */}
                            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#2e2720] bg-[#1e1a16] p-3 transition hover:border-[#c29b68]/40">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#2e2720] bg-[#141210] p-1.5 overflow-hidden">
                                        <Image
                                            src="/images/ublock-origin.svg"
                                            alt="uBlock Origin"
                                            width={32}
                                            height={32}
                                            className="h-full w-full object-contain"
                                            unoptimized
                                        />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="font-sans text-xs font-bold text-[#f5f0e8] truncate">
                                            uBlock Origin
                                        </div>
                                        <div className="font-mono text-[10px] text-[#a89f91] truncate">
                                            Open-source content blocker
                                        </div>
                                    </div>
                                </div>
                                <a
                                    href="https://ublockorigin.com/"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label="Visit official uBlock Origin website"
                                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#2e2720] bg-[#171411] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#c29b68] hover:border-[#c29b68] hover:bg-[#2e2720] hover:text-[#f5f0e8] transition focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#c29b68]"
                                >
                                    <span>Get</span>
                                    <ExternalLink size={11} aria-hidden="true" />
                                </a>
                            </div>
                        </div>

                        {/* Footer with permanent dismissal option */}
                        <div className="flex items-center justify-between pt-1 border-t border-[#2e2720]/60">
                            <span className="font-mono text-[10px] text-[#6e665b]">
                                Safe streaming guide
                            </span>
                            <button
                                type="button"
                                onClick={handleDismissPermanent}
                                className="font-mono text-[10px] text-[#a89f91] hover:text-[#c29b68] transition underline underline-offset-2 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#c29b68] rounded px-1"
                            >
                                Don&apos;t show again
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Floating Trigger Button */}
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-haspopup="dialog"
                aria-expanded={isOpen}
                aria-label="Streaming ad protection safety guide"
                className={`group flex items-center gap-2.5 rounded-full border px-3.5 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c29b68] ${
                    isOpen
                        ? "border-[#c29b68] bg-[#1e1a16] text-[#f5f0e8] shadow-[#c29b68]/10"
                        : "border-[#2e2720] bg-[#171411]/90 text-[#f5f0e8] hover:border-[#c29b68]/70 hover:bg-[#1e1a16] hover:text-[#f5f0e8] shadow-black/70"
                }`}
            >
                <div
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1e1a16] text-[#c29b68] group-hover:scale-110 transition-transform"
                    aria-hidden="true"
                >
                    <ShieldCheck size={14} />
                </div>
                <span className="font-sans text-xs font-semibold tracking-wide">
                    Ad Protection
                </span>
                <span
                    className="h-1.5 w-1.5 rounded-full bg-[#c29b68] animate-pulse"
                    aria-hidden="true"
                />
            </button>
        </aside>
    );
}
