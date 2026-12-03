"use client";

import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type KeyboardEvent as ReactKeyboardEvent,
} from "react";

/**
 * Tracks horizontal scroll overflow edges (`canScrollLeft`, `canScrollRight`),
 * scrolls the active button into view on programmatic changes, and provides
 * ArrowLeft / ArrowRight / Home / End keyboard navigation across rail buttons.
 */
export function useHorizontalRail(activeKey: string) {
    const trackRef = useRef<HTMLDivElement>(null);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);

    const updateEdges = useCallback(() => {
        const el = trackRef.current;
        if (!el) return;
        const left = el.scrollLeft > 2;
        const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
        setCanScrollLeft(left);
        setCanScrollRight(right);
    }, []);

    useEffect(() => {
        const el = trackRef.current;
        if (!el) return;

        updateEdges();
        el.addEventListener("scroll", updateEdges, { passive: true });
        window.addEventListener("resize", updateEdges);

        let observer: ResizeObserver | null = null;
        if (typeof ResizeObserver !== "undefined") {
            observer = new ResizeObserver(updateEdges);
            observer.observe(el);
        }

        return () => {
            el.removeEventListener("scroll", updateEdges);
            window.removeEventListener("resize", updateEdges);
            observer?.disconnect();
        };
    }, [updateEdges]);

    // Ensure selected item stays visible when URL/collection/format changes programmatically.
    useEffect(() => {
        const el = trackRef.current;
        if (!el) return;

        const activeBtn = el.querySelector<HTMLElement>(
            "button.is-active, button.active"
        );
        if (!activeBtn) return;

        const prefersReducedMotion = Boolean(
            window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        );

        activeBtn.scrollIntoView({
            behavior: prefersReducedMotion ? "auto" : "smooth",
            inline: "nearest",
            block: "nearest",
        });

        const timer = window.setTimeout(updateEdges, 180);
        return () => window.clearTimeout(timer);
    }, [activeKey, updateEdges]);

    const handleRailKeyDown = useCallback(
        (event: ReactKeyboardEvent<HTMLElement>) => {
            const el = trackRef.current;
            if (!el) return;

            const buttons = Array.from(
                el.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")
            );
            if (buttons.length === 0) return;

            const currentIndex = buttons.indexOf(
                document.activeElement as HTMLButtonElement
            );
            if (currentIndex === -1) return;

            let nextIndex: number | null = null;
            if (event.key === "ArrowRight") {
                nextIndex = (currentIndex + 1) % buttons.length;
            } else if (event.key === "ArrowLeft") {
                nextIndex = (currentIndex - 1 + buttons.length) % buttons.length;
            } else if (event.key === "Home") {
                nextIndex = 0;
            } else if (event.key === "End") {
                nextIndex = buttons.length - 1;
            }

            if (nextIndex !== null) {
                event.preventDefault();
                const target = buttons[nextIndex];
                target.focus();
                const prefersReducedMotion = Boolean(
                    window.matchMedia?.("(prefers-reduced-motion: reduce)")
                        .matches
                );
                target.scrollIntoView({
                    behavior: prefersReducedMotion ? "auto" : "smooth",
                    inline: "nearest",
                    block: "nearest",
                });
            }
        },
        []
    );

    return {
        trackRef,
        canScrollLeft,
        canScrollRight,
        handleRailKeyDown,
    };
}
