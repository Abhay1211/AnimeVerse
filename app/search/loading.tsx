import AnimeNavbar from "../components/AnimeNavbar";
import { AnimeVerseLoader } from "../components/ui/AnimeVerseLoader";

export default function SearchLoading() {
    return (
        <>
            <AnimeVerseLoader
                title="SEARCHING THE ARCHIVE"
                subtitle="Connecting to catalog search..."
                badge="ANIMEVERSE · ARCHIVE SEARCH"
                variant="screen"
            />
            <AnimeNavbar />
        </>
    );
}

