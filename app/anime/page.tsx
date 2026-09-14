"use client";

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

    return (
        <>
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
