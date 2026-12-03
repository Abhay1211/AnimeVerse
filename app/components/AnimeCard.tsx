"use client";

import { animate, type JSAnimation } from "animejs";
import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

import dynamic from "next/dynamic";

import { formatEpisodeMeta, formatScore } from "../data/anime";
import { seedAnimePreview } from "./anime-detail/AnimeArchiveLoader";

const AnimeCardHoverPreview = dynamic(
    () => import("./AnimeCardHoverPreview"),
    { ssr: false }
);

type AnimeCardProps = {
    id: string;
    title: string;
    nativeTitle?: string;
    image: string;
    banner?: string | null;
    score?: number;
    episodes?: number;
    format?: string;
    year?: number | null;
    status?: string | null;
    studios?: string[];
    genres?: string[];
    description?: string;
    /** YouTube video id for this anime's trailer (AniList `Media.trailer`), or omitted/null when there isn't one. */
    trailerId?: string | null;
    /** MyAnimeList id, when known — passed through to the hover preview's Jikan trailer lookup. */
    idMal?: number | null;
    layout?: "grid" | "list";
    /** Opt-in priority loading for genuinely above-the-fold cards (defaults to lazy). */
    priority?: boolean;
};

/**
 * Grace period on pointer-leave before the preview closes. The preview panel
 * itself is `pointer-events: none` (see globals.css) — it visually overlaps
 * neighbouring cards, and must never intercept the pointer, or a covered
 * card's own hover could never fire and the preview would get stuck on
 * whichever card opened it. So this delay is a debounce against tiny,
 * accidental exits from the card only; it doesn't get cancelled by hovering
 * the (non-interactive, click/hover-through) preview itself.
 */
const CLOSE_DELAY = 200;

/**
 * Only one hover-preview trailer plays at a time. Each <AnimeCard> registers
 * its own close function here while its preview is open; a newly-opening
 * card evicts whichever previous card held it, instead of relying on hover
 * timers to race each other correctly.
 */
let activePreviewClose: (() => void) | null = null;

const isReducedMotion = () =>
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

const isPointerFine = () =>
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(hover: hover) and (pointer: fine)").matches);

export default function AnimeCard({
    id,
    title,
    nativeTitle,
    image,
    banner,
    score,
    episodes,
    format,
    year,
    status,
    studios,
    genres,
    description,
    trailerId,
    idMal,
    layout = "grid",
    priority = false,
}: AnimeCardProps) {
    const cardRef = useRef<HTMLElement | null>(null);
    const posterImgRef = useRef<HTMLImageElement | null>(null);
    const metaRef = useRef<HTMLParagraphElement | null>(null);
    const arrowsRef = useRef<HTMLSpanElement | null>(null);
    const activeAnimsRef = useRef<JSAnimation[]>([]);
    const isHoveredRef = useRef(false);
    const isFocusedWithinRef = useRef(false);
    const isActiveVisualRef = useRef(false);
    const hasAppliedTransformsRef = useRef(false);
    const closeTimer = useRef<number | null>(null);

    const [previewOpen, setPreviewOpen] = useState(false);
    // Captured from the real onMouseEnter event so the cursor-following
    // preview (AnimeCardHoverPreview) can seed its position from where the
    // pointer entered.
    const [initialPointer, setInitialPointer] = useState({ x: 0, y: 0 });

    const setCardRef = useCallback((node: HTMLElement | null) => {
        cardRef.current = node;
    }, []);

    const forceClose = useCallback(() => setPreviewOpen(false), []);

    const cancelActiveAnimations = useCallback(() => {
        for (const anim of activeAnimsRef.current) {
            anim.cancel();
        }
        activeAnimsRef.current = [];
    }, []);

    const runCardAnimation = useCallback(
        (active: boolean) => {
            cancelActiveAnimations();

            const cardNode = cardRef.current;
            if (!cardNode) return;

            const shouldLift =
                layout !== "list" && !cardNode.closest(".library-card");

            if (active) {
                if (isReducedMotion()) return;

                hasAppliedTransformsRef.current = true;

                if (shouldLift) {
                    activeAnimsRef.current.push(
                        animate(cardNode, {
                            y: -2,
                            duration: 240,
                            ease: "out(3)",
                        })
                    );
                }

                if (posterImgRef.current) {
                    activeAnimsRef.current.push(
                        animate(posterImgRef.current, {
                            scale: 1.045,
                            duration: 300,
                            ease: "out(3)",
                        })
                    );
                }

                if (metaRef.current) {
                    activeAnimsRef.current.push(
                        animate(metaRef.current, {
                            opacity: 1,
                            duration: 220,
                            ease: "out(2)",
                        })
                    );
                }

                if (arrowsRef.current) {
                    activeAnimsRef.current.push(
                        animate(arrowsRef.current, {
                            x: 3,
                            duration: 220,
                            ease: "out(3)",
                        })
                    );
                }
                return;
            }

            if (!hasAppliedTransformsRef.current) return;
            hasAppliedTransformsRef.current = false;

            const reduced = isReducedMotion();
            const settleDuration = reduced ? 0 : 220;

            if (shouldLift) {
                activeAnimsRef.current.push(
                    animate(cardNode, {
                        y: 0,
                        duration: reduced ? 0 : 200,
                        ease: "out(2)",
                    })
                );
            }

            if (posterImgRef.current) {
                activeAnimsRef.current.push(
                    animate(posterImgRef.current, {
                        scale: 1,
                        duration: reduced ? 0 : 240,
                        ease: "out(2)",
                    })
                );
            }

            if (metaRef.current) {
                activeAnimsRef.current.push(
                    animate(metaRef.current, {
                        opacity: 0.85,
                        duration: settleDuration,
                        ease: "out(2)",
                    })
                );
            }

            if (arrowsRef.current) {
                activeAnimsRef.current.push(
                    animate(arrowsRef.current, {
                        x: 0,
                        duration: settleDuration,
                        ease: "out(2)",
                    })
                );
            }
        },
        [cancelActiveAnimations, layout]
    );

    const syncCardVisualState = useCallback(() => {
        const shouldBeActive = isHoveredRef.current || isFocusedWithinRef.current;
        if (shouldBeActive === isActiveVisualRef.current) return;
        isActiveVisualRef.current = shouldBeActive;
        runCardAnimation(shouldBeActive);
    }, [runCardAnimation]);

    useEffect(() => {
        return () => {
            if (closeTimer.current) window.clearTimeout(closeTimer.current);
            if (activePreviewClose === forceClose) activePreviewClose = null;
            cancelActiveAnimations();
        };
    }, [forceClose, cancelActiveAnimations]);

    useEffect(() => {
        if (!previewOpen && activePreviewClose === forceClose) {
            activePreviewClose = null;
        }
    }, [previewOpen, forceClose]);

    // Grid-only: the hover preview is a desktop/pointer-fine affordance. List
    // rows (e.g. /genre list view) and touch devices keep plain tap/click
    // behaviour — there's no reliable hover there.
    const canPreview = () => layout !== "list" && isPointerFine();

    const seedPreviewCache = () => {
        seedAnimePreview({
            id,
            title,
            image,
            banner,
        });
    };

    const handlePointerEnter = (event: React.MouseEvent<HTMLElement>) => {
        if (!isPointerFine()) return;

        isHoveredRef.current = true;
        syncCardVisualState();

        if (!canPreview()) return;

        if (closeTimer.current) {
            window.clearTimeout(closeTimer.current);
            closeTimer.current = null;
        }

        if (previewOpen || !cardRef.current) return;

        setInitialPointer({ x: event.clientX, y: event.clientY });

        // Instant — the preview's own content (poster/title/etc.) renders
        // immediately; only the trailer itself has an internal loading state.
        if (activePreviewClose && activePreviewClose !== forceClose) {
            activePreviewClose();
        }
        activePreviewClose = forceClose;

        setPreviewOpen(true);
    };

    const schedulePointerLeave = () => {
        isHoveredRef.current = false;
        syncCardVisualState();

        if (closeTimer.current) window.clearTimeout(closeTimer.current);

        closeTimer.current = window.setTimeout(() => {
            closeTimer.current = null;
            setPreviewOpen(false);
        }, CLOSE_DELAY);
    };

    const handleFocusWithin = (event: React.FocusEvent<HTMLElement>) => {
        let focusVisible = false;
        try {
            focusVisible = event.target.matches(":focus-visible");
        } catch {
            focusVisible = false;
        }
        if (!focusVisible) return;

        isFocusedWithinRef.current = true;
        syncCardVisualState();
    };

    const handleBlurWithin = (event: React.FocusEvent<HTMLElement>) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
            return;
        }
        isFocusedWithinRef.current = false;
        syncCardVisualState();
    };

    const rating = formatScore(score);
    const meta = formatEpisodeMeta(format, episodes);

    return (
        <>
            <article
                ref={setCardRef}
                className="anime-card"
                onMouseEnter={handlePointerEnter}
                onMouseLeave={schedulePointerLeave}
                onFocus={handleFocusWithin}
                onBlur={handleBlurWithin}
            >
                <Link
                    href={`/anime/${id}`}
                    className="anime-card-cover-link"
                    onClick={seedPreviewCache}
                    aria-label={title}
                />
                <span className="anime-card-frame-corner top-left" aria-hidden="true">×</span>
                <span className="anime-card-frame-corner top-right" aria-hidden="true">×</span>
                <span className="anime-card-frame-corner bottom-left" aria-hidden="true">×</span>
                <span className="anime-card-frame-corner bottom-right" aria-hidden="true">×</span>

                <div className="anime-card-image">
                    {/* Next.js Image with responsive sizes for catalog cards (195px / 210px / 155px) */}
                    <Image
                        ref={posterImgRef}
                        src={image}
                        alt={title}
                        fill
                        sizes="(min-width: 1600px) 210px, (max-width: 640px) 155px, 195px"
                        priority={priority}
                        loading={priority ? undefined : "lazy"}
                        decoding="async"
                        className="object-cover"
                    />

                    {rating && (
                        <span className="anime-card-badge anime-card-score">
                            <span className="anime-card-star">★</span>
                            {rating}
                        </span>
                    )}

                    {meta && (
                        <span className="anime-card-badge anime-card-format">
                            {meta}
                        </span>
                    )}
                </div>

                <div className="anime-card-content">
                    <h3>{title}</h3>

                    {layout === "list" ? (
                        (format || episodes) && (
                            <p ref={metaRef} className="anime-card-meta">
                                {format && (
                                    <span className="anime-card-type">
                                        {format}
                                    </span>
                                )}
                                {episodes &&
                                format?.toUpperCase() !== "MOVIE" ? (
                                    <span>SUB {episodes}</span>
                                ) : null}
                            </p>
                        )
                    ) : (
                        nativeTitle && <p ref={metaRef}>{nativeTitle}</p>
                    )}

                    {layout !== "list" && (
                        <Link
                            href={`/anime/${id}`}
                            className="anime-card-watch relative z-[2]"
                            onClick={seedPreviewCache}
                            aria-label={`Watch ${title}`}
                        >
                            <span className="anime-card-watch-corner top-left" aria-hidden="true">+</span>
                            <span className="anime-card-watch-corner top-right" aria-hidden="true">+</span>
                            <span className="anime-card-watch-corner bottom-left" aria-hidden="true">+</span>
                            <span className="anime-card-watch-corner bottom-right" aria-hidden="true">+</span>
                            <span className="anime-card-watch-text">WATCH</span>
                            <span ref={arrowsRef} className="anime-card-arrows" aria-hidden="true">&gt;&gt;&gt;</span>
                        </Link>
                    )}
                </div>
            </article>

            {previewOpen && (
                <AnimeCardHoverPreview
                    anime={{
                        id,
                        title,
                        image,
                        banner,
                        score,
                        episodes,
                        format,
                        year,
                        status,
                        studios,
                        genres,
                        description,
                        trailerId,
                        idMal,
                    }}
                    initialPointer={initialPointer}
                    reducedMotion={
                        typeof window !== "undefined" &&
                        Boolean(
                            window.matchMedia?.(
                                "(prefers-reduced-motion: reduce)"
                            ).matches
                        )
                    }
                />
            )}
        </>
    );
}
