"use client";

import { useEffect, useState } from "react";
import AnimeHero from "../components/AnimeHero";
import AnimeSearch from "../components/AnimeSearch";
import AnimeCategories from "../components/AnimeCategories";
import AnimeRow from "../components/AnimeRow";
import LatestEpisodes from "../components/LatestEpisodes";
import TopTen from "../components/TopTen";
import dynamic from "next/dynamic";
import AnimeNavbar from "../components/AnimeNavbar";
import AnimeGenresSection from "../components/AnimeGenresSection";
import StreamingSafetyNotice from "../components/StreamingSafetyNotice";
import { useHomeAnime } from "../components/useHomeAnime";
import { AnimeRowSkeleton } from "../components/ui/AnimeSkeletons";

const RatingsTimeline = dynamic(
    () => import("../components/RatingsTimeline")
);

export default function AnimePage() {
    const {
        heroAnime,
        latestEpisodes,
        topAiring,
        mostPopular,
        mostFavorite,
        latestCompleted,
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
        const prefersReducedMotion =
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({
            top: 0,
            behavior: prefersReducedMotion ? "auto" : "smooth",
        });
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
                    className="group relative flex items-center gap-2 px-4 sm:px-5 py-1.5 sm:py-2 rounded-b-md border-x border-b border-[#2e2720] bg-[#171411] hover:bg-[#1e1a16] hover:border-[#c29b68] transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#c29b68] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0f0d0b]"
                    aria-label="Scroll to top of AnimeVerse"
                    title="Back to top"
                >
                    {/* Subtle top bronze line along the viewport edge */}
                    <span
                        className="absolute -top-[1px] inset-x-2 h-[1px] bg-[#2e2720] group-hover:bg-[#c29b68] transition-colors"
                        aria-hidden="true"
                    />

                    {/* Restrained bronze beacon dot */}
                    <span
                        className="h-1.5 w-1.5 rounded-full bg-[#c29b68] shrink-0"
                        aria-hidden="true"
                    />

                    {/* Brand label */}
                    <span className="font-mono text-[11px] sm:text-xs font-bold tracking-[0.2em] text-[#f5f0e8] select-none uppercase">
                        ANIME<span className="text-[#c29b68] font-normal ml-0.5">VERSE</span>
                    </span>
                </button>
            </div>

            <AnimeNavbar />

            <main className="anime-page">
                {/* 1. Hero section */}
                <AnimeHero
                    anime={
                        heroAnime.length
                            ? heroAnime
                            : topAiring
                    }
                    sourceAnime={topAiring}
                    targetCount={15}
                />

                {/* 2. Anime search */}
                <AnimeSearch />

                {/* 3. Category navigation */}
                <AnimeCategories />

                {/* 4-6. Main anime discovery sections, Latest Episodes, & Catalog rows */}
                <div className="anime-catalog">
                    {loading ? (
                        <div className="space-y-8" role="status" aria-label="Loading anime catalog rows">
                            <span className="sr-only">Loading anime catalog rows...</span>
                            <AnimeRowSkeleton title="TOP AIRING" count={6} />
                            <AnimeRowSkeleton title="MOST POPULAR" count={6} />
                            <AnimeRowSkeleton title="RECENTLY ADDED" count={6} />
                        </div>
                    ) : (
                        <>
                            <LatestEpisodes episodes={latestEpisodes} />

                            <AnimeRow
                                title="TOP AIRING"
                                anime={topAiring}
                                showAllHref="/browse?collection=top-airing"
                            />

                            <AnimeRow
                                title="MOST POPULAR"
                                anime={mostPopular}
                                showAllHref="/browse?collection=most-popular"
                            />

                            <AnimeRow
                                title="MOST FAVORITE"
                                anime={mostFavorite}
                                showAllHref="/browse?collection=most-favorite"
                            />

                            <AnimeRow
                                title="RECENTLY ADDED"
                                anime={recentlyAdded}
                                showAllHref="/browse?collection=recently-added"
                            />

                            <AnimeRow
                                title="TOP UPCOMING"
                                anime={topUpcoming}
                                showAllHref="/browse?collection=top-upcoming"
                            />
                        </>
                    )}
                </div>

                {/* 7. Top 10 Rankings */}
                <TopTen
                    day={topAiring}
                    week={mostPopular}
                    month={mostFavorite}
                />

                {/* 8. Genre Selector */}
                <AnimeGenresSection />

                {/* 9. Ratings Timeline Section */}
                <RatingsTimeline
                    anime={[
                        ...heroAnime,
                        ...topAiring,
                        ...mostPopular,
                        ...mostFavorite,
                        ...latestCompleted,
                        ...recentlyAdded,
                        ...topUpcoming,
                    ]}
                    loading={loading}
                />
            </main>

            {/* Floating Ad Protection & Streaming Safety Notice */}
            <StreamingSafetyNotice />
        </>
    );
}
