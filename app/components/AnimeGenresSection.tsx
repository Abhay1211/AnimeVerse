"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ArrowRight, RotateCcw } from "lucide-react";
import { GENRES } from "../data/genres";

export default function AnimeGenresSection() {
    const router = useRouter();
    const [selectedGenres, setSelectedGenres] = useState<string[]>([]);

    const toggleGenre = (genre: string) => {
        setSelectedGenres((prev) =>
            prev.includes(genre)
                ? prev.filter((g) => g !== genre)
                : [...prev, genre]
        );
    };

    const clearGenres = () => {
        setSelectedGenres([]);
    };

    const handleExplore = () => {
        if (selectedGenres.length === 0) {
            router.push("/browse");
        } else {
            router.push(`/browse?genres=${encodeURIComponent(selectedGenres.join(","))}`);
        }
    };

    return (
        <section className="genres-section" aria-label="Browse anime by genre">
            <div className="genres-container">
                {/* Technical Corner Markers */}
                <span className="section-corner corner-tl" aria-hidden="true">+</span>
                <span className="section-corner corner-tr" aria-hidden="true">+</span>
                <span className="section-corner corner-bl" aria-hidden="true">+</span>
                <span className="section-corner corner-br" aria-hidden="true">+</span>

                {/* Section Header */}
                <div className="genres-header">
                    <div className="genres-heading">
                        <span className="genres-label">DIRECTORY</span>
                        <h2>GENRE SELECTOR</h2>
                    </div>

                    <div className="genres-header-right">
                        {selectedGenres.length > 0 ? (
                            <div className="genres-selection-pill">
                                <span>{`${selectedGenres.length} SELECTED`}</span>
                                <button
                                    type="button"
                                    onClick={clearGenres}
                                    className="genres-pill-clear"
                                    title="Clear genre selection"
                                >
                                    <RotateCcw size={10} aria-hidden="true" />
                                    CLEAR
                                </button>
                            </div>
                        ) : (
                            <span className="genres-tag-label">BROWSE BY TAG</span>
                        )}
                    </div>
                </div>

                {/* Genre Chips Grid */}
                <div className="genres-grid" role="group" aria-label="Genre selection options">
                    {GENRES.map((genre, index) => {
                        const isSelected = selectedGenres.includes(genre);
                        return (
                            <button
                                key={genre}
                                type="button"
                                onClick={() => toggleGenre(genre)}
                                className={`genre-chip ${isSelected ? "selected" : ""}`}
                                aria-pressed={isSelected}
                                title={`${isSelected ? "Deselect" : "Select"} ${genre}`}
                            >
                                <span className="genre-chip-index" aria-hidden="true">
                                    {`#${String(index + 1).padStart(2, "0")}`}
                                </span>
                                <span className="genre-chip-name">
                                    {genre.toUpperCase()}
                                </span>
                                {isSelected ? (
                                    <Check size={12} className="genre-chip-check text-[#c29b68]" aria-hidden="true" />
                                ) : null}
                            </button>
                        );
                    })}
                </div>

                {/* Floating/Bottom Action Bar when genres are selected */}
                {selectedGenres.length > 0 && (
                    <div className="genres-action-bar">
                        <div className="genres-action-info">
                            <span className="genres-action-label">{"ACTIVE SELECTION:"}</span>
                            <span className="genres-action-names">
                                {selectedGenres.slice(0, 4).join(" · ").toUpperCase()}
                                {selectedGenres.length > 4 ? ` +${selectedGenres.length - 4} MORE` : ""}
                            </span>
                        </div>

                        <div className="genres-action-buttons">
                            <button
                                type="button"
                                onClick={handleExplore}
                                className="genres-action-submit"
                            >
                                <span>{`EXPLORE ${selectedGenres.length} GENRE${selectedGenres.length > 1 ? "S" : ""}`}</span>
                                <ArrowRight size={13} aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                onClick={clearGenres}
                                className="genres-action-clear"
                            >
                                RESET
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}
