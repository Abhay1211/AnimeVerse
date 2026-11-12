import AnimeNavbar from "../components/AnimeNavbar";
import { AnimeVerseLoader } from "../components/ui/AnimeVerseLoader";

export default function BrowseLoading() {
    return (
        <>
            <AnimeVerseLoader
                title="EXPLORING THE ARCHIVE"
                subtitle="Opening catalog shelves..."
                badge="ANIMEVERSE · CATALOG INDEX"
                variant="screen"
            />
            <AnimeNavbar />
        </>
    );
}

