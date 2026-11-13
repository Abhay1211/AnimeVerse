import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ExternalLink, ShieldCheck, Database, Film } from "lucide-react";
import AnimeNavbar from "../components/AnimeNavbar";

export const metadata = {
    title: "Credits & Attributions | AnimeVerse",
    description: "Data providers, API credits, and legal attributions for AnimeVerse.",
};

export default function CreditsPage() {
    return (
        <div className="min-h-screen bg-[#0f0d0b] text-[#f5f0e8] flex flex-col justify-between">
            <AnimeNavbar />

            <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
                {/* Back Link */}
                <div className="mb-6">
                    <Link
                        href="/anime"
                        className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#a89f91] hover:text-[#c29b68] transition-colors"
                    >
                        <ArrowLeft size={14} />
                        <span>Back to Archive</span>
                    </Link>
                </div>

                {/* Editorial Header */}
                <header className="mb-10 pb-6 border-b border-[#2e2720]">
                    <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-[#c29b68] mb-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#c29b68]" />
                        <span>System Archive // Attributions & Legal Notices</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold font-mono tracking-tight text-[#f5f0e8]">
                        Credits & Attributions
                    </h1>
                    <p className="mt-2 text-sm sm:text-base text-[#a89f91] max-w-2xl leading-relaxed">
                        AnimeVerse aggregates metadata, artwork, trailers, and catalog information from community APIs and partner platforms to power its Classic Anime Editorial Archive.
                    </p>
                </header>

                <div className="space-y-6">
                    {/* TMDB Attribution Section */}
                    <section
                        className="rounded-xl border border-[#2e2720] bg-[#171411] p-6 sm:p-8 relative overflow-hidden"
                        aria-labelledby="tmdb-attribution-heading"
                    >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
                            <div className="flex-1">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="w-8 h-8 rounded-lg border border-[#c29b68]/30 bg-[#1e1a16] flex items-center justify-center text-[#c29b68]">
                                        <Film size={16} />
                                    </div>
                                    <div>
                                        <h2
                                            id="tmdb-attribution-heading"
                                            className="text-lg sm:text-xl font-bold font-mono text-[#f5f0e8]"
                                        >
                                            The Movie Database (TMDB)
                                        </h2>
                                        <span className="text-[11px] font-mono uppercase tracking-wider text-[#a89f91]">
                                            Cinematic Trailers, Backdrops & Logos
                                        </span>
                                    </div>
                                </div>

                                <p className="text-sm text-[#a89f91] leading-relaxed mb-5">
                                    Certain anime metadata, high-resolution backdrop artwork, franchise logos, and official cinematic trailers displayed across AnimeVerse detail pages and carousels are provided by The Movie Database (TMDB).
                                </p>

                                {/* Mandatory Notice Callout */}
                                <div className="p-4 rounded-lg border border-[#c29b68]/20 bg-[#1e1a16]/90 mb-5">
                                    <p className="text-xs sm:text-sm font-mono text-[#f5f0e8] leading-relaxed">
                                        &ldquo;This product uses the TMDB API but is not endorsed or certified by TMDB.&rdquo;
                                    </p>
                                </div>

                                <Link
                                    href="https://www.themoviedb.org"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 text-xs font-mono text-[#c29b68] hover:text-[#d4a373] underline underline-offset-4 transition-colors"
                                >
                                    <span>Visit The Movie Database</span>
                                    <ExternalLink size={12} />
                                </Link>
                            </div>

                            {/* Official TMDB Logo */}
                            <div className="shrink-0 pt-1 flex flex-col items-start sm:items-end">
                                <div className="p-3 rounded-lg border border-[#2e2720] bg-[#0f0d0b]">
                                    <Image
                                        src="/images/tmdb-logo.svg"
                                        alt="The Movie Database (TMDB) Logo"
                                        width={120}
                                        height={16}
                                        className="h-4 w-auto object-contain"
                                        priority
                                    />
                                </div>
                                <span className="text-[10px] font-mono text-[#6e665b] mt-1.5">
                                    Official Partner Logo
                                </span>
                            </div>
                        </div>
                    </section>

                    {/* AniList Attribution Section */}
                    <section
                        className="rounded-xl border border-[#2e2720] bg-[#171411] p-6 sm:p-8"
                        aria-labelledby="anilist-attribution-heading"
                    >
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-8 h-8 rounded-lg border border-[#2e2720] bg-[#1e1a16] flex items-center justify-center text-[#c29b68]">
                                <Database size={16} />
                            </div>
                            <div>
                                <h2
                                    id="anilist-attribution-heading"
                                    className="text-lg sm:text-xl font-bold font-mono text-[#f5f0e8]"
                                >
                                    AniList GraphQL API
                                </h2>
                                <span className="text-[11px] font-mono uppercase tracking-wider text-[#a89f91]">
                                    Core Catalog, Cast & Airing Schedules
                                </span>
                            </div>
                        </div>

                        <p className="text-sm text-[#a89f91] leading-relaxed mb-4">
                            Anime catalog data, character dossiers, voice actor credits, staff listings, user library synchronization, and airing schedule timelines are powered by the AniList public GraphQL API.
                        </p>

                        <Link
                            href="https://anilist.co"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-mono text-[#c29b68] hover:text-[#d4a373] underline underline-offset-4 transition-colors"
                        >
                            <span>Visit AniList</span>
                            <ExternalLink size={12} />
                        </Link>
                    </section>

                    {/* TheTVDB Attribution Section */}
                    <section
                        className="rounded-xl border border-[#2e2720] bg-[#171411] p-6 sm:p-8"
                        aria-labelledby="tvdb-attribution-heading"
                    >
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-8 h-8 rounded-lg border border-[#2e2720] bg-[#1e1a16] flex items-center justify-center text-[#c29b68]">
                                <ShieldCheck size={16} />
                            </div>
                            <div>
                                <h2
                                    id="tvdb-attribution-heading"
                                    className="text-lg sm:text-xl font-bold font-mono text-[#f5f0e8]"
                                >
                                    TheTVDB API
                                </h2>
                                <span className="text-[11px] font-mono uppercase tracking-wider text-[#a89f91]">
                                    Secondary Artwork & Franchise Logistics
                                </span>
                            </div>
                        </div>

                        <p className="text-sm text-[#a89f91] leading-relaxed mb-4">
                            Supplemental television artwork and secondary franchise series logos are queried through TheTVDB v4 API.
                        </p>

                        <Link
                            href="https://thetvdb.com"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-mono text-[#c29b68] hover:text-[#d4a373] underline underline-offset-4 transition-colors"
                        >
                            <span>Visit TheTVDB</span>
                            <ExternalLink size={12} />
                        </Link>
                    </section>
                </div>
            </main>

            {/* Site Footer */}
            <footer className="relative z-20 border-t border-[#2e2720] py-12 px-4 sm:px-6 lg:px-8 bg-[#0f0d0b] mt-16">
                <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6 text-center sm:text-left">
                    <div className="flex items-center gap-2.5">
                        <div className="h-6 w-6 rounded-md border border-[#2e2720] bg-[#171411] flex items-center justify-center font-mono font-bold text-[10px] text-[#f5f0e8]">
                            AV
                        </div>
                        <span className="font-mono text-xs tracking-wider text-[#f5f0e8] font-semibold">
                            ANIME<span className="text-[#c29b68] font-light">VERSE</span>
                        </span>
                        <span className="text-[#2e2720] font-mono text-xs">|</span>
                        <span className="font-mono text-[10px] text-[#6e665b] tracking-widest uppercase">
                            WATCH • EXPLORE • IMMERSE
                        </span>
                    </div>

                    <div className="flex items-center gap-6 font-mono text-xs text-[#a89f91]">
                        <Link href="/anime" className="hover:text-[#f5f0e8] transition">
                            Home
                        </Link>
                        <Link href="/browse" className="hover:text-[#f5f0e8] transition">
                            Catalog
                        </Link>
                        <Link href="/schedule" className="hover:text-[#f5f0e8] transition">
                            Schedule
                        </Link>
                        <Link href="/library" className="hover:text-[#f5f0e8] transition">
                            Library
                        </Link>
                        <Link href="/credits" className="text-[#c29b68] font-semibold transition">
                            Credits
                        </Link>
                        <Link href="/auth" className="hover:text-[#f5f0e8] transition">
                            Sign In
                        </Link>
                    </div>

                    <div className="font-mono text-[11px] text-[#6e665b]">
                        © 2026 AnimeVerse. All rights reserved.
                    </div>
                </div>
            </footer>
        </div>
    );
}

