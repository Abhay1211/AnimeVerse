import AnimeNavbar from "../components/AnimeNavbar";
import { AnimeVerseLoader } from "../components/ui/AnimeVerseLoader";

export default function AnimeHubLoading() {
    return (
        <>
            <AnimeVerseLoader
                title="LOADING ANIME"
                subtitle="Preparing your next discovery..."
                badge="ANIMEVERSE · THE ANIME ARCHIVE"
                variant="screen"
            />
            <AnimeNavbar />
        </>
    );
}

