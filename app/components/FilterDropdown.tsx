"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useRef } from "react";

export type FilterOption = {
    value: string;
    label: string;
};

type FilterDropdownProps = {
    label: string;
    value: string;
    options: FilterOption[];
    onChange: (value: string) => void;
    /** Only one filter dropdown is open at a time — coordinated by the parent. */
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
};

/**
 * Compact AnimeVerse-styled replacement for a native `<select>` — used for
 * Status/Season/Year on /browse. Native `<option>` highlighting can't be
 * restyled reliably across browsers, so this renders the option list itself
 * (buttons in a scrollable menu) instead of fighting select/option CSS.
 *
 * Opens downward, anchored to its own trigger (`position:absolute; top:100%`),
 * so it never inherits the native <select>'s "flip upward near the bottom of
 * the screen" behavior — that's what made the old Year dropdown open upward
 * and cover most of the page.
 */
export default function FilterDropdown({
    label,
    value,
    options,
    onChange,
    isOpen,
    onOpenChange,
}: FilterDropdownProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const current = options.find((option) => option.value === value) ?? options[0];

    useEffect(() => {
        if (!isOpen) return;

        const handlePointerDown = (event: MouseEvent) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                onOpenChange(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") onOpenChange(false);
        };

        document.addEventListener("mousedown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("mousedown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen, onOpenChange]);

    return (
        <div className="filter-dropdown" ref={containerRef}>
            <span>{label}</span>

            <button
                type="button"
                className="filter-dropdown-trigger font-mono"
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                onClick={() => onOpenChange(!isOpen)}
            >
                <span className="filter-dropdown-value">{current?.label}</span>
                <ChevronDown
                    size={14}
                    className={isOpen ? "is-open" : ""}
                    aria-hidden="true"
                />
            </button>

            {isOpen && (
                <ul className="filter-dropdown-menu" role="listbox">
                    {options.map((option) => (
                        <li key={option.value || "all"}>
                            <button
                                type="button"
                                role="option"
                                aria-selected={option.value === value}
                                className={`filter-dropdown-option font-mono${
                                    option.value === value ? " is-selected" : ""
                                }`}
                                onClick={() => {
                                    onChange(option.value);
                                    onOpenChange(false);
                                }}
                            >
                                {option.label}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
