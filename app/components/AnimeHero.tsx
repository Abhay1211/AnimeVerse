"use client";

import { ArrowLeft, ArrowRight, LayoutGrid, Play } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
    useEffect,
    useMemo,
    useRef,
    useState,
    type CSSProperties,
    type PointerEvent as ReactPointerEvent,
} from "react";
import { AnimeHeroSkeleton } from "./ui/AnimeSkeletons";
import { isValidLogoUrl } from "../lib/logoValidation";

type Anime = {
    id: string;
    title: string;
    description: string;
    genres: string[];
    poster: string;
    banner: string | null;
    logo: string | null;
    type?: string;
    episodes?: number | null;
    year?: number | null;
};

type AnimeHeroProps = {
    anime: Anime[];
    sourceAnime?: Anime[];
    targetCount?: number;
};

/** Horizontal drag distance (px) that equals moving the carousel one card. */
const DRAG_STEP = 128;
/** Cards rendered on each side of the active card (7-card fan needs ≥ 3). */
const RENDER_RADIUS = 4;
/** Matches `.anime-carousel-item`'s 0.6s transform transition, plus a small
 *  buffer — how long a click/tap-triggered move locks out further activation. */
const TRANSITION_LOCK_MS = 650;

const pad = (n: number) => String(n).padStart(2, "0");

export default function AnimeHero({
    anime,
    sourceAnime,
    targetCount = 15,
}: AnimeHeroProps) {
    const router = useRouter();

    const [failedLogoUrls, setFailedLogoUrls] = useState<Set<string>>(
        () => new Set()
    );

    // Filter to only eligible anime with valid, verified logos
    const eligibleAnime = useMemo(() => {
        const seen = new Set<string>();
        const result: Anime[] = [];
        const desiredCount = targetCount ?? 15;

        const candidatePool =
            sourceAnime && sourceAnime.length > 0
                ? [...anime, ...sourceAnime]
                : anime;

        for (const item of candidatePool) {
            if (!item || !item.id || seen.has(item.id)) continue;

            if (isValidLogoUrl(item.logo) && !failedLogoUrls.has(item.logo)) {
                seen.add(item.id);
                result.push(item);
                if (result.length >= desiredCount) {
                    break;
                }
            }
        }

        return result;
    }, [anime, sourceAnime, targetCount, failedLogoUrls]);

    const total = eligibleAnime.length;

    const [activeIndex, setActiveIndex] = useState(0);
    // Fractional offset (in cards) the whole fan is shifted by while dragging.
    const [dragUnits, setDragUnits] = useState(0);
    const [dragging, setDragging] = useState(false);

    const safeActiveIndex =
        total > 0 ? ((activeIndex % total) + total) % total : 0;

    const pointerId = useRef<number | null>(null);
    const startX = useRef(0);
    const movedRef = useRef(false);
    const pressedCard = useRef<number | null>(null);

    // Locked for the duration of the card-stack's transform transition after
    // a click/tap/arrow/auto-advance move, so a second activation can't land
    // mid-animation. A ref (not state) — this is a pure interaction guard,
    // not something that needs to trigger a render. A drag can still
    // interrupt it, which is fine: dragging tracks the pointer 1:1 and the
    // CSS disables the transition entirely while `.is-dragging`.
    const locked = useRef(false);
    const unlockTimer = useRef<number | null>(null);

    const lockTransition = () => {
        locked.current = true;
        if (unlockTimer.current) window.clearTimeout(unlockTimer.current);
        unlockTimer.current = window.setTimeout(() => {
            locked.current = false;
            unlockTimer.current = null;
        }, TRANSITION_LOCK_MS);
    };

    useEffect(() => {
        return () => {
            if (unlockTimer.current) window.clearTimeout(unlockTimer.current);
        };
    }, []);

    const renderRadius = Math.min(
        RENDER_RADIUS,
        Math.max(1, Math.floor((total - 1) / 2))
    );

    // Auto-advance, paused while the pointer is down on the carousel or a
    // click/tap-triggered transition is still animating. Uses the functional
    // updater (not `goTo`) so this one persistent interval — set up once per
    // `total` — never closes over a stale `activeIndex`.
    useEffect(() => {
        if (total < 2) return;

        const id = window.setInterval(() => {
            if (pointerId.current !== null || locked.current) return;
            setActiveIndex((i) => (i + 1) % total);
            lockTransition();
        }, 8000);

        return () => window.clearInterval(id);
    }, [total]);

    const wrap = (i: number) => (total > 0 ? ((i % total) + total) % total : 0);

    const goTo = (i: number) => {
        if (locked.current || total === 0) return;
        setActiveIndex(wrap(i));
        lockTransition();
    };

    const next = () => goTo(safeActiveIndex + 1);
    const prev = () => goTo(safeActiveIndex - 1);

    /** Signed shortest offset of card `i` from the active card. */
    const circularOffset = (i: number) => {
        if (total === 0) return 0;
        let o = i - safeActiveIndex;
        if (o > total / 2) o -= total;
        if (o < -total / 2) o += total;
        return o;
    };

    const onPointerDown = (
        event: ReactPointerEvent<HTMLDivElement>
    ) => {
        if (total < 2) return;

        pointerId.current = event.pointerId;
        startX.current = event.clientX;
        movedRef.current = false;

        const card = (event.target as HTMLElement).closest<HTMLElement>(
            "[data-card-index]"
        );
        pressedCard.current = card
            ? Number(card.dataset.cardIndex)
            : null;

        setDragging(true);
        event.currentTarget.setPointerCapture(event.pointerId);
    };

    const onPointerMove = (
        event: ReactPointerEvent<HTMLDivElement>
    ) => {
        if (pointerId.current !== event.pointerId) return;

        const dx = event.clientX - startX.current;
        if (Math.abs(dx) > 4) movedRef.current = true;

        const limit = renderRadius - 0.5;
        setDragUnits(
            Math.max(-limit, Math.min(limit, dx / DRAG_STEP))
        );
    };

    const endDrag = (
        event: ReactPointerEvent<HTMLDivElement>
    ) => {
        if (pointerId.current !== event.pointerId) return;

        pointerId.current = null;
        setDragging(false);

        if (!movedRef.current) {
            // A tap, not a drag. Tapping a side/back card promotes that
            // exact card to front; tapping the front card itself advances,
            // same as the existing next-arrow behaviour.
            if (pressedCard.current !== null) {
                if (pressedCard.current === safeActiveIndex) {
                    next();
                } else {
                    goTo(pressedCard.current);
                }
            }
            setDragUnits(0);
            return;
        }

        // Snap to the card closest to centre.
        const steps = Math.round(dragUnits);
        setDragUnits(0);
        if (steps !== 0) goTo(safeActiveIndex - steps);
    };

    if (total === 0) {
        return <AnimeHeroSkeleton />;
    }

    const activeAnime = eligibleAnime[safeActiveIndex];
    const genres = activeAnime.genres?.slice(0, 4) ?? [];

    return (
        <section className="anime-hero">
            {/* Background (AniList banner via TMDB, else AniList poster) */}
            <div
                key={activeAnime.id}
                className="anime-hero-background"
                style={{
                    backgroundImage: `url("${activeAnime.banner || activeAnime.poster}")`,
                }}
            />

            <div className="anime-hero-overlay" />

            {/* Featured counters */}
            <div className="anime-hero-counter anime-hero-counter-left">
                FEATURED{" "}
                <span className="anime-hero-counter-sep">/</span>{" "}
                <span className="anime-hero-counter-num">
                    {pad(safeActiveIndex + 1)}
                </span>
            </div>

            <div className="anime-hero-counter anime-hero-counter-right">
                <span className="anime-hero-counter-num">
                    {pad(safeActiveIndex + 1)}
                </span>{" "}
                <span className="anime-hero-counter-sep">/</span>{" "}
                {pad(total)}{" "}
                <span className="anime-hero-counter-total">
                    TOTAL
                </span>
            </div>

            {/* 7-card fan carousel (poster = AniList coverImage.extraLarge) */}
            <div
                className={`anime-carousel${
                    dragging ? " is-dragging" : ""
                }`}
                role="group"
                aria-label="Featured anime carousel"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
            >
                {eligibleAnime.map((item, index) => {
                    const base = circularOffset(index);
                    if (Math.abs(base) > renderRadius) return null;

                    const offset = base + dragUnits;
                    const distance = Math.abs(offset);

                    return (
                        <div
                            key={item.id}
                            data-card-index={index}
                            className={`anime-carousel-item${
                                index === safeActiveIndex
                                    ? " active"
                                    : ""
                            }`}
                            style={
                                {
                                    "--offset": offset,
                                    "--distance": distance,
                                } as CSSProperties
                            }
                        >
                            <div className="anime-carousel-card">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={item.poster}
                                    alt=""
                                    draggable={false}
                                    decoding="async"
                                    fetchPriority={
                                        index === safeActiveIndex
                                            ? "high"
                                            : "auto"
                                    }
                                    loading={
                                        Math.abs(base) <= 1
                                            ? "eager"
                                            : "lazy"
                                    }
                                />
                                <div className="anime-carousel-card-shade" />
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Arrows */}
            <div className="anime-hero-controls">
                <button
                    type="button"
                    className="anime-hero-arrow anime-hero-arrow-left"
                    onClick={prev}
                    aria-label="Previous anime"
                >
                    <ArrowLeft size={22} />
                </button>

                <button
                    type="button"
                    className="anime-hero-arrow anime-hero-arrow-right"
                    onClick={next}
                    aria-label="Next anime"
                >
                    <ArrowRight size={22} />
                </button>
            </div>

            {/* Metadata + logo + genres */}
            <div className="anime-hero-title">
                <p className="anime-hero-meta">
                    {activeAnime.type && (
                        <span className="anime-hero-meta-pill">
                            <span className="anime-hero-meta-dot" />
                            {activeAnime.type}
                        </span>
                    )}

                    {activeAnime.episodes ? (
                        <>
                            <span className="anime-hero-meta-sep">
                                |
                            </span>
                            <span>{activeAnime.episodes} EP</span>
                        </>
                    ) : null}

                    {activeAnime.year ? (
                        <>
                            <span className="anime-hero-meta-sep">
                                |
                            </span>
                            <span>{activeAnime.year}</span>
                        </>
                    ) : null}
                </p>

                <h1 className="sr-only">{activeAnime.title}</h1>
                <Image
                    src={activeAnime.logo!}
                    alt={activeAnime.title}
                    width={280}
                    height={84}
                    className="anime-hero-logo"
                    loading="eager"
                    decoding="async"
                    unoptimized={activeAnime.logo!.endsWith(".svg")}
                    onError={() => {
                        if (activeAnime.logo) {
                            const brokenUrl = activeAnime.logo;
                            setFailedLogoUrls((prev) => {
                                const nextSet = new Set(prev);
                                nextSet.add(brokenUrl);
                                return nextSet;
                            });
                        }
                    }}
                />

                {genres.length > 0 && (
                    <p className="anime-hero-genres">
                        {genres.join(" · ")}
                    </p>
                )}

            </div>

            {/* Main actions — DO NOT restyle */}
            <div className="anime-hero-actions">
                <button
                    type="button"
                    className="anime-hero-watch"
                    onClick={() =>
                        router.push(`/anime/${activeAnime.id}`)
                    }
                >
                    <Play size={16} fill="currentColor" />

                    <span>WATCH NOW</span>
                </button>

                <button
                    type="button"
                    className="anime-hero-browse"
                    onClick={() => router.push("/browse")}
                >
                    <LayoutGrid size={16} />

                    <span>BROWSE</span>
                </button>
            </div>
        </section>
    );
}
