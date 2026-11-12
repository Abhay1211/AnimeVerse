import AnimeNavbar from "./components/AnimeNavbar";
import { AnimeVerseLoader } from "./components/ui/AnimeVerseLoader";

export default function RootLoading() {
    return (
        <>
            <AnimeVerseLoader
                title="LOADING ANIME"
                subtitle="Opening the anime archive..."
                badge="ANIMEVERSE · THE ANIME ARCHIVE"
                variant="screen"
            />
            <AnimeNavbar />
        </>
    );
}

