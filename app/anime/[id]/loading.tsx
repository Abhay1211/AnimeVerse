"use client";

import { useParams } from "next/navigation";
import AnimeNavbar from "../../components/AnimeNavbar";
import AnimeArchiveLoader from "../../components/anime-detail/AnimeArchiveLoader";

export default function AnimeDetailLoading() {
    const params = useParams();
    const id = params?.id as string | undefined;
    return (
        <>
            <AnimeArchiveLoader animeId={id} />
            <AnimeNavbar />
        </>
    );
}
