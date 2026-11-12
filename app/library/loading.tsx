import AnimeNavbar from "../components/AnimeNavbar";
import { AnimeVerseLoader } from "../components/ui/AnimeVerseLoader";

export default function LibraryLoading() {
    return (
        <>
            <AnimeVerseLoader
                title="OPENING YOUR COLLECTION"
                subtitle="Retrieving your anime library..."
                badge="ANIMEVERSE · PERSONAL LIBRARY"
                variant="screen"
            />
            <AnimeNavbar />
        </>
    );
}

