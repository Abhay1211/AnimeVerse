"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef } from "react";

import { GENRES } from "../data/genres";

export default function AnimeCategories() {
    const router = useRouter();
    const categoriesRef = useRef<HTMLDivElement>(null);

    const scrollCategories = (direction: "left" | "right") => {
        categoriesRef.current?.scrollBy({
            left: direction === "right" ? 300 : -300,
            behavior: "smooth",
        });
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
        </div>

        <button
            type="button"
            className="anime-category-arrow anime-category-arrow-right"
            onClick={() => scrollCategories("right")}
            aria-label="Next genres"
        >
            <ChevronRight size={18} />
        </button>
    </section>
);
}
