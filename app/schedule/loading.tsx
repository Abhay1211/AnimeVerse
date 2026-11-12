import AnimeNavbar from "../components/AnimeNavbar";
import { AnimeVerseLoader } from "../components/ui/AnimeVerseLoader";

export default function ScheduleLoading() {
    return (
        <>
            <AnimeVerseLoader
                title="RELEASE SCHEDULE"
                subtitle="Retrieving live broadcast schedule..."
                badge="ANIMEVERSE · BROADCAST TIMELINE"
                variant="screen"
            />
            <AnimeNavbar />
        </>
    );
}

