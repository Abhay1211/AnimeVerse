"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import ConfirmModal from "./ConfirmModal";
import { GENRES } from "../data/genres";

/**
 * Once a visitor confirms the 18+ notice, remembered locally so it doesn't
 * nag on every visit — mirrors the `animeverse:*` localStorage convention
 * used elsewhere (see AnimeVerseVideoPlayer's subtitle/auto-next settings).
 */
const ADULT_CONFIRM_KEY = "animeverse:adult-confirmed";

function hasConfirmedAdult(): boolean {
    if (typeof window === "undefined") return false;

    try {
        return window.localStorage.getItem(ADULT_CONFIRM_KEY) === "true";
    } catch {
        return false;
    }
}

function rememberAdultConfirmed() {
    try {
        window.localStorage.setItem(ADULT_CONFIRM_KEY, "true");
    } catch {
        // Best-effort only — worst case the notice just reappears next visit.
    }
}

export default function AnimeCategories() {
    const router = useRouter();
    const categoriesRef = useRef<HTMLDivElement>(null);
    const [adultConfirmOpen, setAdultConfirmOpen] = useState(false);

    const scrollCategories = (direction: "left" | "right") => {
        categoriesRef.current?.scrollBy({
            left: direction === "right" ? 300 : -300,
            behavior: "smooth",
        });
    };

    // The dedicated 18+ category never routes through /genre/[genre] like the
    // real AniList genres below — it's not a genre at all, but AniList's own
    // `isAdult` flag, applied server-side via /browse?adult=true (see
    // /api/anime/browse). First visit asks for a one-time confirmation;
    // later visits (remembered via ADULT_CONFIRM_KEY) go straight through.
    const enterAdultCategory = () => {
        if (hasConfirmedAdult()) {
            router.push("/browse?adult=true");
            return;
        }

        setAdultConfirmOpen(true);
    };

    const confirmAdultCategory = () => {
        rememberAdultConfirmed();
        setAdultConfirmOpen(false);
        router.push("/browse?adult=true");
    };

    return (
    <section className="anime-categories" aria-label="Anime genres">
        <button
            type="button"
            className="anime-category-arrow anime-category-arrow-left"
            onClick={() => scrollCategories("left")}
            aria-label="Previous genres"
        >
            <ChevronLeft size={18} />
        </button>

        <div
            ref={categoriesRef}
            className="anime-categories-track"
        >
            {GENRES.map((genre, index) => (
                <button
                    key={genre}
                    type="button"
                    className="anime-category font-mono"
                    onClick={() =>
                        router.push(
                            `/genre/${encodeURIComponent(genre)}`
                        )
                    }
                >
                    <span className="anime-category-cmd">
                        {`CMD_${String(index + 1).padStart(2, "0")}`}
                    </span>
                    <span className="anime-category-name">
                        {genre.toUpperCase()}
                    </span>
                </button>
            ))}

            <button
                type="button"
                className="anime-category font-mono"
                onClick={enterAdultCategory}
            >
                <span className="anime-category-cmd">
                    {`CMD_${String(GENRES.length + 1).padStart(2, "0")}`}
                </span>
                <span className="anime-category-name">18+</span>
            </button>
        </div>

        <button
            type="button"
            className="anime-category-arrow anime-category-arrow-right"
            onClick={() => scrollCategories("right")}
            aria-label="Next genres"
        >
            <ChevronRight size={18} />
        </button>

        <ConfirmModal
            open={adultConfirmOpen}
            title="18+ Adult Content"
            description="This section contains 18+ adult content. Continue?"
            confirmLabel="Continue"
            cancelLabel="Cancel"
            onConfirm={confirmAdultCategory}
            onClose={() => setAdultConfirmOpen(false)}
        />
    </section>
);
}
