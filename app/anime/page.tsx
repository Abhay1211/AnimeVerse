"use client";

import { useEffect, useState } from "react";
import AnimeHero from "../components/AnimeHero";
import AnimeSearch from "../components/AnimeSearch";
import AnimeCategories from "../components/AnimeCategories";
import AnimeRow from "../components/AnimeRow";
import LatestEpisodes from "../components/LatestEpisodes";
import TopTen from "../components/TopTen";
import AnimeNavbar from "../components/AnimeNavbar";
import { useHomeAnime } from "../components/useHomeAnime";

export default function AnimePage() {
    const {
        heroAnime,
        latestEpisodes,
        topAiring,
        mostPopular,
        mostFavorite,
        recentlyAdded,
        topUpcoming,
        loading,
    } = useHomeAnime();

    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 80);
        };

        window.addEventListener("scroll", handleScroll, { passive: true });
        handleScroll();

        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    const scrollToTop = () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    return (
        <>
            {/* Floating hanging brand tab (revealed on scroll) */}
            <div
                className={`fixed top-0 left-1/2 -translate-x-1/2 z-50 transition-all duration-300 ease-out ${
                    scrolled
                        ? "translate-y-0 opacity-100 pointer-events-auto"
                        : "-translate-y-full opacity-0 pointer-events-none"
                }`}
            >
                <button
                    type="button"
                    onClick={scrollToTop}
                    className="group relative flex items-center gap-2 px-4 sm:px-5 py-1.5 sm:py-2 rounded-b-xl border-x border-b border-white/15 bg-[#030712]/90 hover:bg-[#030712] hover:border-cyan-400/40 backdrop-blur-2xl shadow-[0_8px_28px_rgba(0,0,0,0.85),0_0_16px_rgba(6,182,212,0.18)] hover:shadow-[0_8px_32px_rgba(0,0,0,0.95),0_0_24px_rgba(6,182,212,0.35)] transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    aria-label="Scroll to top of AnimeVerse"
                    title="Back to top"
                >
                    {/* Subtle top cyan light line along the viewport edge */}
                    <span
                        className="absolute -top-[1px] inset-x-2 h-[2px] bg-gradient-to-r from-transparent via-cyan-400/80 to-transparent group-hover:via-cyan-300 transition-opacity"
                        aria-hidden="true"
                    />

                    {/* Glowing pulse beacon */}
                    <span
                        className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.9)] animate-pulse shrink-0"
                        aria-hidden="true"
                    />

                    {/* Brand label */}
                    <span className="font-mono text-[11px] sm:text-xs font-bold tracking-[0.28em] text-white select-none uppercase">
                        ANIME<span className="text-cyan-400 font-light ml-0.5">VERSE</span>
                    </span>
                </button>
            </div>

            <AnimeNavbar />

            <main className="anime-page">

            <AnimeHero
                anime={
                    heroAnime.length
                        ? heroAnime
                        : topAiring.slice(0, 15)
                }
            />

            <AnimeSearch />

            <AnimeCategories />

            <div className="anime-catalog">
                {loading ? (
                    <p>Loading anime...</p>
                ) : (
                    <>
                        <LatestEpisodes episodes={latestEpisodes} />

                        <AnimeRow
                            title="TOP AIRING"
                            label="///"
                            anime={topAiring}
                            showAllHref="/browse?collection=top-airing"
                        />

                        <AnimeRow
                            title="MOST POPULAR"
                            label="///"
                            anime={mostPopular}
                            showAllHref="/browse?collection=most-popular"
                        />

                        <AnimeRow
                            title="MOST FAVORITE"
                            label="///"
                            anime={mostFavorite}
                            showAllHref="/browse?collection=most-favorite"
                        />

                        <AnimeRow
                            title="RECENTLY ADDED"
                            label="///"
                            anime={recentlyAdded}
                            showAllHref="/browse?collection=recently-added"
                        />

                        <AnimeRow
                            title="TOP UPCOMING"
                            label="///"
                            anime={topUpcoming}
                            showAllHref="/browse?collection=top-upcoming"
                        />
                    </>
                )}
            </div>

            {/* Top 10 intentionally stays at the bottom */}
            <TopTen
                day={topAiring}
                week={mostPopular}
                month={mostFavorite}
            />
            </main>
        </>
    );
}
