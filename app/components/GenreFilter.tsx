"use client";

import { ChevronDown, Search } from "lucide-react";
import {
    useEffect,
    useMemo,
    useRef,
    useState,
    type KeyboardEvent as ReactKeyboardEvent,
} from "react";

type GenreFilterProps = {
    /** Every selectable genre (canonical spelling). */
    allGenres: readonly string[];
    /** Currently committed genre selection. */
    selected: string[];
    /** Called with the new selection (on Apply, or on every change when `autoApply`). */
    onApply: (genres: string[]) => void;
    /**
     * When true, each toggle / clear is committed immediately and the Apply
     * button is hidden. Default (false) keeps the staged Apply-to-commit flow.
     */
    autoApply?: boolean;
    /** Optional custom label for the trigger button (defaults to "Filter"). */
    triggerLabel?: string;
    /** When true, displays the active genre count badge on the trigger button. */
    showSelectedBadge?: boolean;
};

/**
 * Reference-style multi-select genre dropdown used on /genre/[genre] and
 * /browse. By default the selection is staged locally and only committed via
 * Apply; pass `autoApply` to commit every change immediately.
 */
export default function GenreFilter({
    allGenres,
    selected,
    onApply,
    autoApply = false,
    triggerLabel = "Filter",
    showSelectedBadge = false,
}: GenreFilterProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [working, setWorking] = useState<string[]>(selected);

    const containerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

    // Keep the staged selection in sync with the committed one whenever the
    // parent commits a new selection (adjust-state-during-render — no effect).
    const selectedKey = selected.join("|");
    const [syncedKey, setSyncedKey] = useState(selectedKey);
    if (selectedKey !== syncedKey) {
        setSyncedKey(selectedKey);
        setWorking(selected);
    }

    // Close when clicking outside the dropdown.
    useEffect(() => {
        if (!open) return;

        const handlePointerDown = (event: MouseEvent) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(
                    event.target as Node
                )
            ) {
                setOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                setOpen(false);
                triggerRef.current?.focus();
            }
        };

        document.addEventListener("mousedown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("mousedown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [open]);

    const visibleGenres = useMemo(() => {
        const term = query.trim().toLowerCase();

        if (!term) return allGenres;

        return allGenres.filter((genre) =>
            genre.toLowerCase().includes(term)
        );
    }, [allGenres, query]);

    const commit = (next: string[]) => {
        setWorking(next);
        if (autoApply) onApply(next);
    };

    const toggleGenre = (genre: string) => {
        commit(
            working.includes(genre)
                ? working.filter((item) => item !== genre)
                : [...working, genre]
        );
    };

    const handleTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
        if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            setOpen(true);
        }
    };

    const handleSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
        if (event.key === "ArrowDown" && visibleGenres.length > 0) {
            event.preventDefault();
            optionRefs.current[0]?.focus();
        }
    };

    const handleOptionKeyDown = (
        event: ReactKeyboardEvent<HTMLButtonElement>,
        index: number
    ) => {
        if (visibleGenres.length === 0) return;

        if (event.key === "ArrowDown") {
            event.preventDefault();
            const nextIndex = (index + 1) % visibleGenres.length;
            optionRefs.current[nextIndex]?.focus();
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            if (index === 0) {
                searchInputRef.current?.focus();
            } else {
                optionRefs.current[index - 1]?.focus();
            }
        } else if (event.key === "Home") {
            event.preventDefault();
            optionRefs.current[0]?.focus();
        } else if (event.key === "End") {
            event.preventDefault();
            optionRefs.current[visibleGenres.length - 1]?.focus();
        }
    };

    return (
        <div
            className="genre-filter"
            ref={containerRef}
            onBlur={(event) => {
                if (
                    open &&
                    !event.currentTarget.contains(
                        event.relatedTarget as Node | null
                    )
                ) {
                    setOpen(false);
                }
            }}
        >
            <button
                ref={triggerRef}
                type="button"
                className={`genre-filter-trigger font-mono${selected.length > 0 && showSelectedBadge ? " has-selection" : ""}`}
                onClick={() => setOpen((value) => !value)}
                onKeyDown={handleTriggerKeyDown}
                aria-haspopup="listbox"
                aria-expanded={open}
            >
                <span>{triggerLabel}</span>
                {showSelectedBadge && selected.length > 0 && (
                    <span className="genre-filter-badge">{selected.length}</span>
                )}
                <ChevronDown
                    size={14}
                    className={`genre-filter-chevron ${
                        open ? "is-open" : ""
                    }`}
                    aria-hidden="true"
                />
            </button>

            {open && (
                <div className="genre-filter-panel">
                    <div className="genre-filter-search">
                        <Search size={14} aria-hidden="true" />
                        <input
                            ref={searchInputRef}
                            type="text"
                            className="font-mono"
                            placeholder="Search genres..."
                            aria-label="Filter genres list"
                            value={query}
                            onChange={(event) =>
                                setQuery(event.target.value)
                            }
                            onKeyDown={handleSearchKeyDown}
                            autoFocus
                        />
                    </div>

                    <span className="genre-filter-count">
                        {working.length} selected
                    </span>

                    <div
                        className="genre-filter-list"
                        role="listbox"
                        aria-label="Genres"
                        aria-multiselectable="true"
                    >
                        {visibleGenres.map((genre, index) => {
                            const isSelected = working.includes(genre);
                            return (
                                <button
                                    key={genre}
                                    ref={(el) => {
                                        optionRefs.current[index] = el;
                                    }}
                                    type="button"
                                    role="option"
                                    aria-selected={isSelected}
                                    className={`genre-filter-option font-mono ${
                                        isSelected ? "is-selected" : ""
                                    }`}
                                    onKeyDown={(event) =>
                                        handleOptionKeyDown(event, index)
                                    }
                                    onClick={() => toggleGenre(genre)}
                                >
                                    {genre}
                                </button>
                            );
                        })}

                        {visibleGenres.length === 0 && (
                            <span className="genre-filter-empty">
                                No genres
                            </span>
                        )}
                    </div>

                    <div className={`genre-filter-actions${autoApply ? " is-auto" : ""}`}>
                        {!autoApply && (
                            <button
                                type="button"
                                className="genre-filter-apply font-mono"
                                onClick={() => {
                                    onApply(working);
                                    setOpen(false);
                                }}
                            >
                                Apply
                            </button>
                        )}

                        <button
                            type="button"
                            className="genre-filter-clear font-mono"
                            onClick={() => commit([])}
                        >
                            Clear
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
