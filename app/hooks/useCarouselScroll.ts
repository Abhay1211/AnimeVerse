"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

export interface UseCarouselScrollOptions {
    /** Distance in pixels to scroll per click. Defaults to 80% of scroller clientWidth or 420px. */
    step?: number;
    /** Dependencies that may change scroller contents (e.g. anime list length). */
    deps?: unknown[];
}

export interface UseCarouselScrollResult {
    canScrollLeft: boolean;
    canScrollRight: boolean;
    scroll: (direction: "left" | "right", customStep?: number) => void;
    updateScrollState: () => void;
}

export function useCarouselScroll(
    ref: RefObject<HTMLElement | null>,
    options: UseCarouselScrollOptions = {}
): UseCarouselScrollResult {
    const { step, deps = [] } = options;

    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);

    const updateScrollState = useCallback(() => {
        const el = ref.current;
        if (!el) {
            setCanScrollLeft(false);
            setCanScrollRight(false);
            return;
        }

        const maxScrollLeft = el.scrollWidth - el.clientWidth;
        // Buffer of 4px to account for fractional pixel rounding across zoom levels
        setCanScrollLeft(el.scrollLeft > 4);
        setCanScrollRight(maxScrollLeft > 4 && el.scrollLeft < maxScrollLeft - 4);
    }, [ref]);

    const scroll = useCallback(
        (direction: "left" | "right", customStep?: number) => {
            const el = ref.current;
            if (!el) return;

            const distance =
                customStep ??
                step ??
                Math.max(280, Math.round(el.clientWidth * 0.75));

            const delta = direction === "left" ? -distance : distance;
            el.scrollBy({ left: delta, behavior: "smooth" });
        },
        [ref, step]
    );

    // Track scroll events passively
    useEffect(() => {
        const el = ref.current;
        if (!el) return;

        let frameId: number | null = null;
        const handleScroll = () => {
            if (frameId !== null) cancelAnimationFrame(frameId);
            frameId = requestAnimationFrame(() => {
                updateScrollState();
                frameId = null;
            });
        };

        el.addEventListener("scroll", handleScroll, { passive: true });
        updateScrollState();

        // Observe resize on scroller or window
        const resizeObserver = new ResizeObserver(() => {
            updateScrollState();
        });
        resizeObserver.observe(el);

        return () => {
            if (frameId !== null) cancelAnimationFrame(frameId);
            el.removeEventListener("scroll", handleScroll);
            resizeObserver.disconnect();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ref, updateScrollState, ...deps]);

    return {
        canScrollLeft,
        canScrollRight,
        scroll,
        updateScrollState,
    };
}

