"use client";

import { RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { GENRES } from "../../data/genres";
import type { FilterOption } from "../FilterDropdown";

export type MobileFilterDraft = {
    status: string;
    season: string;
    seasonYear: string;
    genres: string[];
};

type BrowseMobileFilterSheetProps = {
    open: boolean;
    committed: MobileFilterDraft;
    statusOptions: FilterOption[];
    seasonOptions: FilterOption[];
    yearOptions: FilterOption[];
    returnFocusRef: RefObject<HTMLButtonElement | null>;
    onClose: () => void;
    onApply: (draft: MobileFilterDraft) => void;
};

export default function BrowseMobileFilterSheet({
    open,
    committed,
    statusOptions,
    seasonOptions,
    yearOptions,
    returnFocusRef,
    onClose,
    onApply,
}: BrowseMobileFilterSheetProps) {
    const [draft, setDraft] = useState<MobileFilterDraft>(committed);
    const [genreSearch, setGenreSearch] = useState("");
    const [prevOpen, setPrevOpen] = useState(open);

    const sheetRef = useRef<HTMLDivElement>(null);
    const closeBtnRef = useRef<HTMLButtonElement>(null);

    // Reseed temporary draft state each time the sheet opens.
    if (open !== prevOpen) {
        setPrevOpen(open);
        if (open) {
            setDraft(committed);
            setGenreSearch("");
        }
    }

    // Lock background body scroll and manage keyboard Escape + focus trap.
    useEffect(() => {
        if (!open) return;

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const frame = window.requestAnimationFrame(() => {
            closeBtnRef.current?.focus();
        });

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                onClose();
                return;
            }

            if (event.key === "Tab" && sheetRef.current) {
                const focusables = Array.from(
                    sheetRef.current.querySelectorAll<HTMLElement>(
                        'button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])'
                    )
                );
                if (focusables.length === 0) return;
                const first = focusables[0];
                const last = focusables[focusables.length - 1];

                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        };

        document.addEventListener("keydown", handleKeyDown);
        const restoreEl = returnFocusRef.current;

        return () => {
            window.cancelAnimationFrame(frame);
            document.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = prevOverflow;
            restoreEl?.focus();
        };
    }, [open, onClose, returnFocusRef]);

    const visibleGenres = useMemo(() => {
        const term = genreSearch.trim().toLowerCase();
        if (!term) return GENRES;
        return GENRES.filter((g) => g.toLowerCase().includes(term));
    }, [genreSearch]);

    if (!open) return null;

    const draftCount =
        draft.genres.length +
        (draft.status ? 1 : 0) +
        (draft.season ? 1 : 0) +
        (draft.seasonYear ? 1 : 0);

    const toggleGenre = (genre: string) => {
        setDraft((prev) => ({
            ...prev,
            genres: prev.genres.includes(genre)
                ? prev.genres.filter((item) => item !== genre)
                : [...prev.genres, genre],
        }));
    };

    const handleResetDraft = () => {
        setDraft({
            status: "",
            season: "",
            seasonYear: "",
            genres: [],
        });
        setGenreSearch("");
    };

    return (
        <div
            className="browse-sheet-backdrop"
            onClick={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >
            <div
                ref={sheetRef}
                className="browse-filter-sheet"
                role="dialog"
                aria-modal="true"
                aria-labelledby="browse-filter-sheet-title"
            >
                <div className="browse-sheet-header">
                    <div className="browse-sheet-title-wrap">
                        <SlidersHorizontal
                            size={15}
                            className="text-[#c29b68]"
                            aria-hidden="true"
                        />
                        <h2 id="browse-filter-sheet-title">
                            Archive Filters
                            {draftCount > 0 ? ` (${draftCount})` : ""}
                        </h2>
                    </div>

                    <button
                        ref={closeBtnRef}
                        type="button"
                        className="browse-sheet-close"
                        onClick={onClose}
                        aria-label="Close filters"
                    >
                        <X size={18} aria-hidden="true" />
                    </button>
                </div>

                <div className="browse-sheet-body">
                    {/* STATUS */}
                    <div className="browse-sheet-group">
                        <span className="browse-sheet-label">STATUS</span>
                        <div className="browse-sheet-pills">
                            {statusOptions.map((opt) => {
                                const selected = draft.status === opt.value;
                                return (
                                    <button
                                        key={opt.value || "all"}
                                        type="button"
                                        className={`browse-sheet-pill${
                                            selected ? " is-selected" : ""
                                        }`}
                                        aria-pressed={selected}
                                        onClick={() =>
                                            setDraft((prev) => ({
                                                ...prev,
                                                status: opt.value,
                                            }))
                                        }
                                    >
                                        {opt.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* SEASON */}
                    <div className="browse-sheet-group">
                        <span className="browse-sheet-label">SEASON</span>
                        <div className="browse-sheet-pills">
                            {seasonOptions.map((opt) => {
                                const selected = draft.season === opt.value;
                                return (
                                    <button
                                        key={opt.value || "all"}
                                        type="button"
                                        className={`browse-sheet-pill${
                                            selected ? " is-selected" : ""
                                        }`}
                                        aria-pressed={selected}
                                        onClick={() =>
                                            setDraft((prev) => ({
                                                ...prev,
                                                season: opt.value,
                                            }))
                                        }
                                    >
                                        {opt.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* YEAR */}
                    <div className="browse-sheet-group">
                        <label
                            htmlFor="browse-sheet-year-select"
                            className="browse-sheet-label"
                        >
                            RELEASE YEAR
                        </label>
                        <select
                            id="browse-sheet-year-select"
                            className="browse-sheet-select font-mono"
                            value={draft.seasonYear}
                            onChange={(event) =>
                                setDraft((prev) => ({
                                    ...prev,
                                    seasonYear: event.target.value,
                                }))
                            }
                        >
                            {yearOptions.map((opt) => (
                                <option
                                    key={opt.value || "all"}
                                    value={opt.value}
                                >
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* GENRES MULTI-SELECT */}
                    <div className="browse-sheet-group">
                        <div className="browse-sheet-group-head">
                            <span className="browse-sheet-label">
                                GENRES ({draft.genres.length} SELECTED)
                            </span>
                        </div>

                        <div className="browse-sheet-genre-search">
                            <Search size={14} aria-hidden="true" />
                            <input
                                type="text"
                                className="font-mono"
                                placeholder="Filter genres..."
                                aria-label="Filter genres inside sheet"
                                value={genreSearch}
                                onChange={(event) =>
                                    setGenreSearch(event.target.value)
                                }
                            />
                        </div>

                        <div className="browse-sheet-pills">
                            {visibleGenres.map((genre) => {
                                const selected = draft.genres.includes(genre);
                                return (
                                    <button
                                        key={genre}
                                        type="button"
                                        className={`browse-sheet-pill${
                                            selected ? " is-selected" : ""
                                        }`}
                                        aria-pressed={selected}
                                        onClick={() => toggleGenre(genre)}
                                    >
                                        {genre}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                <div className="browse-sheet-footer">
                    <button
                        type="button"
                        className="browse-sheet-reset font-mono"
                        onClick={handleResetDraft}
                    >
                        <RotateCcw size={13} aria-hidden="true" />
                        <span>Reset</span>
                    </button>

                    <button
                        type="button"
                        className="browse-sheet-apply font-mono"
                        onClick={() => {
                            onApply(draft);
                            onClose();
                        }}
                    >
                        Apply Filters{draftCount > 0 ? ` (${draftCount})` : ""}
                    </button>
                </div>
            </div>
        </div>
    );
}
