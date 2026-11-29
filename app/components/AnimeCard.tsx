"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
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
}: AnimeCardProps) {
    const router = useRouter();
    const cardRef = useRef<HTMLElement | null>(null);
    const closeTimer = useRef<number | null>(null);

    const [previewOpen, setPreviewOpen] = useState(false);
    // Mirrors `cardRef` into state — refs can't be read during render, but
    // the preview needs the live element to decide whether/what to render.
    const [cardElement, setCardElement] = useState<HTMLElement | null>(null);
    // Captured from the real onMouseEnter event (same reasoning as
    // `cardElement` above — refs can't be read during render) so the
    // cursor-following preview (AnimeCardHoverPreview) can seed its position
    // from exactly where the pointer actually entered, instead of a
    // default/origin position that would otherwise jump into place on the
    // first frame. Set alongside `previewOpen` in the same handler, so both
    // land in the same batched rerender — no extra render cost.
    const [initialPointer, setInitialPointer] = useState({ x: 0, y: 0 });

    const setCardRef = useCallback((node: HTMLElement | null) => {
        cardRef.current = node;
        setCardElement(node);
    }, []);

    const forceClose = useCallback(() => setPreviewOpen(false), []);

    useEffect(() => {
        return () => {
            if (closeTimer.current) window.clearTimeout(closeTimer.current);
            if (activePreviewClose === forceClose) activePreviewClose = null;
        };
    }, [forceClose]);

    useEffect(() => {
        if (!previewOpen && activePreviewClose === forceClose) {
            activePreviewClose = null;
        }
    }, [previewOpen, forceClose]);

    // Grid-only: the hover preview is a desktop/pointer-fine affordance. List
    // rows (e.g. /genre list view) and touch devices keep plain tap/click
    // behaviour — there's no reliable hover there.
    const canPreview = () =>
        layout !== "list" &&
        typeof window !== "undefined" &&
        Boolean(
            window.matchMedia?.("(hover: hover) and (pointer: fine)").matches
        );

    const openAnime = () => {
        seedAnimePreview({
            id,
            title,
            image,
            banner,
        });
        router.push(`/anime/${id}`);
    };

    const handlePointerEnter = (event: React.MouseEvent<HTMLElement>) => {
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
        if (closeTimer.current) window.clearTimeout(closeTimer.current);

        closeTimer.current = window.setTimeout(() => {
            closeTimer.current = null;
            setPreviewOpen(false);
        }, CLOSE_DELAY);
    };

    const rating = formatScore(score);
    const meta = formatEpisodeMeta(format, episodes);

    return (
        <>
            <article
                ref={setCardRef}
                className="anime-card"
                onClick={openAnime}
                role="link"
                tabIndex={0}
                onMouseEnter={handlePointerEnter}
                onMouseLeave={schedulePointerLeave}
                onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openAnime();
                    }
                }}
            >
                <span className="anime-card-frame-corner top-left" aria-hidden="true">×</span>
                <span className="anime-card-frame-corner top-right" aria-hidden="true">×</span>
                <span className="anime-card-frame-corner bottom-left" aria-hidden="true">×</span>
                <span className="anime-card-frame-corner bottom-right" aria-hidden="true">×</span>

                <div className="anime-card-image">
                    {/* Next.js Image with responsive sizes for catalog cards (195px / 210px / 155px) */}
                    <Image
                        src={image}
                        alt={title}
                        fill
                        sizes="(min-width: 1600px) 210px, (max-width: 640px) 155px, 195px"
                        loading="lazy"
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
                            <p className="anime-card-meta">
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
                        nativeTitle && <p>{nativeTitle}</p>
                    )}

                    {layout !== "list" && (
                        <Link
                            href={`/anime/${id}`}
                            className="anime-card-watch"
                            onClick={(event) => event.stopPropagation()}
                            aria-label={`Watch ${title}`}
                        >
                            <span className="anime-card-watch-corner top-left" aria-hidden="true">+</span>
                            <span className="anime-card-watch-corner top-right" aria-hidden="true">+</span>
                            <span className="anime-card-watch-corner bottom-left" aria-hidden="true">+</span>
                            <span className="anime-card-watch-corner bottom-right" aria-hidden="true">+</span>
                            <span className="anime-card-watch-text">WATCH</span>
                            <span className="anime-card-arrows" aria-hidden="true">&gt;&gt;&gt;</span>
                        </Link>
                    )}
                </div>
            </article>

            {previewOpen && cardElement && (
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
