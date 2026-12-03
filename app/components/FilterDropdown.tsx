"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";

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
    const triggerRef = useRef<HTMLButtonElement>(null);
    const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const current = options.find((option) => option.value === value) ?? options[0];

    useEffect(() => {
        if (!isOpen) return;

        // Focus selected option (or first) when menu opens via click/keyboard.
        const selectedIndex = Math.max(
            0,
            options.findIndex((opt) => opt.value === value)
        );
        const frame = window.requestAnimationFrame(() => {
            optionRefs.current[selectedIndex]?.focus();
        });

        const handlePointerDown = (event: MouseEvent) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                onOpenChange(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                onOpenChange(false);
                triggerRef.current?.focus();
            }
        };

        document.addEventListener("mousedown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            window.cancelAnimationFrame(frame);
            document.removeEventListener("mousedown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen, onOpenChange, options, value]);

    const handleTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
        if (!isOpen && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            onOpenChange(true);
        }
    };

    const handleOptionKeyDown = (
        event: ReactKeyboardEvent<HTMLButtonElement>,
        index: number
    ) => {
        if (options.length === 0) return;
        let nextIndex: number | null = null;

        if (event.key === "ArrowDown") {
            event.preventDefault();
            nextIndex = (index + 1) % options.length;
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            nextIndex = (index - 1 + options.length) % options.length;
        } else if (event.key === "Home") {
            event.preventDefault();
            nextIndex = 0;
        } else if (event.key === "End") {
            event.preventDefault();
            nextIndex = options.length - 1;
        } else if (event.key === "Tab") {
            onOpenChange(false);
        }

        if (nextIndex !== null) {
            optionRefs.current[nextIndex]?.focus();
        }
    };

    return (
        <div className="filter-dropdown" ref={containerRef}>
            <span>{label}</span>

            <button
                ref={triggerRef}
                type="button"
                className="filter-dropdown-trigger font-mono"
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                onClick={() => onOpenChange(!isOpen)}
                onKeyDown={handleTriggerKeyDown}
            >
                <span className="filter-dropdown-value">{current?.label}</span>
                <ChevronDown
                    size={14}
                    className={isOpen ? "is-open" : ""}
                    aria-hidden="true"
                />
            </button>

            {isOpen && (
                <ul
                    className="filter-dropdown-menu"
                    role="listbox"
                    aria-label={label}
                >
                    {options.map((option, index) => (
                        <li key={option.value || "all"}>
                            <button
                                ref={(el) => {
                                    optionRefs.current[index] = el;
                                }}
                                type="button"
                                role="option"
                                aria-selected={option.value === value}
                                className={`filter-dropdown-option font-mono${
                                    option.value === value ? " is-selected" : ""
                                }`}
                                onKeyDown={(event) =>
                                    handleOptionKeyDown(event, index)
                                }
                                onClick={() => {
                                    onChange(option.value);
                                    onOpenChange(false);
                                    triggerRef.current?.focus();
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
