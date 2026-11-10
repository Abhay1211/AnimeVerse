"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { GENRES } from "../data/genres";
import { useCarouselScroll } from "../hooks/useCarouselScroll";
import ConfirmModal from "./ConfirmModal";
import CarouselNavButton from "./ui/CarouselNavButton";

const ADULT_CONFIRM_KEY = "animeverse_adult_confirmed";

function hasConfirmedAdult(): boolean {
    if (typeof window === "undefined") return false;
    try {
        return window.sessionStorage.getItem(ADULT_CONFIRM_KEY) === "true";
    } catch {
        return false;
    }
}

function rememberAdultConfirmed() {
    try {
        window.sessionStorage.setItem(ADULT_CONFIRM_KEY, "true");
    } catch {
        // Best-effort only — worst case the notice just reappears next visit.
    }
}

export default function AnimeCategories() {
    const router = useRouter();
    const categoriesRef = useRef<HTMLDivElement>(null);
    const [adultConfirmOpen, setAdultConfirmOpen] = useState(false);

    const { canScrollLeft, canScrollRight, scroll } = useCarouselScroll(
        categoriesRef,
        { step: 320, deps: [GENRES.length] }
    );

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
            <CarouselNavButton
                direction="left"
                size="md"
                disabled={!canScrollLeft}
                onClick={() => scroll("left")}
                label="Previous genres"
                className="anime-category-arrow anime-category-arrow-left"
            />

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

            <CarouselNavButton
                direction="right"
                size="md"
                disabled={!canScrollRight}
                onClick={() => scroll("right")}
                label="Next genres"
                className="anime-category-arrow anime-category-arrow-right"
            />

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
