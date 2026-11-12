import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Compass, Search } from "lucide-react";
import AnimeNavbar from "./components/AnimeNavbar";

export const metadata: Metadata = {
    title: "404 — Record Not Found | AnimeVerse",
    description: "The requested archive record or catalog entry could not be located in AnimeVerse.",
};

export default function NotFound() {
    return (
        <>
            <AnimeNavbar />
            <main className="anime-not-found-page min-h-[100dvh] flex flex-col items-center justify-center px-4 sm:px-6 lg:px-8 pt-24 pb-16 bg-[#0f0d0b] text-[#f5f0e8] text-center">
                <div className="w-full max-w-xl mx-auto flex flex-col items-center">
                    {/* Editorial Archive Badge */}
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#2e2720] bg-[#171411] mb-6 font-mono text-[11px] font-medium tracking-[0.25em] text-[#c29b68] uppercase">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#c29b68]" aria-hidden="true" />
                        <span>DOCUMENT NOT LOCATED</span>
                    </div>

                    {/* Prominent Editorial 404 Number */}
                    <div className="font-mono text-7xl sm:text-8xl md:text-9xl font-bold tracking-tight text-[#2e2720] select-none leading-none mb-3">
                        404
                    </div>

                    {/* Primary Heading */}
                    <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-[#f5f0e8] mb-3">
                        Archival Record Not Found
                    </h1>

                    {/* Editorial Explanation */}
                    <p className="text-xs sm:text-sm md:text-base text-[#a89f91] max-w-md mx-auto leading-relaxed mb-8">
                        The catalog dossier or archival entry you requested does not exist in the current AnimeVerse index, or may have been reclassified.
                    </p>

                    {/* Action Links */}
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full max-w-md">
                        <Link
                            href="/"
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#c29b68] text-[#0f0d0b] font-mono text-xs font-bold tracking-wider uppercase hover:bg-[#d4a373] active:scale-[0.99] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c29b68]"
                        >
                            <ArrowLeft size={14} aria-hidden="true" />
                            <span>Return Home</span>
                        </Link>

                        <Link
                            href="/browse"
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-[#2e2720] bg-[#171411] text-[#f5f0e8] font-mono text-xs font-semibold tracking-wider uppercase hover:border-[#c29b68] hover:text-[#c29b68] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c29b68]"
                        >
                            <Compass size={14} aria-hidden="true" />
                            <span>Browse Catalog</span>
                        </Link>

                        <Link
                            href="/search"
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-[#2e2720] bg-[#171411] text-[#f5f0e8] font-mono text-xs font-semibold tracking-wider uppercase hover:border-[#c29b68] hover:text-[#c29b68] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c29b68]"
                        >
                            <Search size={14} aria-hidden="true" />
                            <span>Search</span>
                        </Link>
                    </div>

                    {/* Archive System Metadata Footer */}
                    <div className="mt-12 pt-6 border-t border-[#2e2720]/60 w-full max-w-xs font-mono text-[10px] text-[#6e665b] tracking-widest uppercase">
                        {"SYS://ERROR_STATUS_404 · AV_ARCHIVE"}
                    </div>
                </div>
            </main>
        </>
    );
}

