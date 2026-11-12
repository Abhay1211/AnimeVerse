import AnimeNavbar from "../components/AnimeNavbar";
import { AnimeVerseLoader } from "../components/ui/AnimeVerseLoader";

export default function ProfileLoading() {
    return (
        <>
            <AnimeVerseLoader
                title="OPENING YOUR COLLECTION"
                subtitle="Retrieving your profile and records..."
                badge="ANIMEVERSE · USER PROFILE"
                variant="screen"
            />
            <AnimeNavbar />
        </>
    );
}

