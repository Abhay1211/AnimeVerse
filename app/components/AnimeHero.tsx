"use client";

import {
    animate,
    createScope,
    createTimeline,
    stagger,
    utils,
    type JSAnimation,
} from "animejs";
import { ArrowLeft, ArrowRight, LayoutGrid, Play } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type CSSProperties,
    type PointerEvent as ReactPointerEvent,
} from "react";
import { AnimeHeroSkeleton } from "./ui/AnimeSkeletons";
import { isValidLogoUrl } from "../lib/logoValidation";

type HeroBgLayer = {
    id: string;
    url: string;
};

type AnimeHeroScope = ReturnType<typeof createScope>;
type AnimeHeroTimeline = ReturnType<typeof createTimeline>;

const isReducedMotion = () =>
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

const clearInlineMotionStyles = (el: HTMLElement | null) => {
    if (!el) return;
    el.style.opacity = "";
    el.style.transform = "";
    el.style.filter = "";
};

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

        if (result.length === 0 && candidatePool.length > 0) {
            for (const item of candidatePool) {
                if (!item || !item.id || seen.has(item.id)) continue;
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
    // Track whether the hero has moved past its initial slide so Phase 1 owns
    // only the first entrance while Phase 4 choreographs slide transitions.
    const [slideChanged, setSlideChanged] = useState(false);
    const [outgoingBg, setOutgoingBg] = useState<HeroBgLayer | null>(null);
    const [fallbackBgIds, setFallbackBgIds] = useState<Set<string>>(
        () => new Set()
    );
    const [preloadAdjacent, setPreloadAdjacent] = useState(false);
    // Fractional offset (in cards) the whole fan is shifted by while dragging.
    const [dragUnits, setDragUnits] = useState(0);
    const dragUnitsRef = useRef(0);
    const [dragging, setDragging] = useState(false);

    const safeActiveIndex =
        total > 0 ? ((activeIndex % total) + total) % total : 0;
    const activeAnime = total > 0 ? eligibleAnime[safeActiveIndex] : null;

    const heroRef = useRef<HTMLElement | null>(null);
    const initialBgImgRef = useRef<HTMLImageElement | null>(null);
    const outgoingBgRef = useRef<HTMLDivElement | null>(null);
    const incomingBgRef = useRef<HTMLDivElement | null>(null);
    const incomingBgImgRef = useRef<HTMLImageElement | null>(null);
    const logoImgRef = useRef<HTMLImageElement | null>(null);

    const hasAnimatedEntranceRef = useRef(false);
    const entranceScopeRef = useRef<AnimeHeroScope | null>(null);
    const bgTimelineRef = useRef<AnimeHeroTimeline | null>(null);
    const textTimelineRef = useRef<AnimeHeroTimeline | null>(null);
    const logoAnimRef = useRef<JSAnimation | null>(null);

    const isMountedRef = useRef(true);
    const displayedBgRef = useRef<HeroBgLayer | null>(null);
    const decodedBgUrlsRef = useRef<Set<string>>(new Set());
    const preloadedBgUrlsRef = useRef<Set<string>>(new Set());
    const bgSeqRef = useRef(0);
    const slideDirectionRef = useRef<1 | -1>(1);
    const safeActiveIndexRef = useRef(safeActiveIndex);
    const eligibleAnimeRef = useRef(eligibleAnime);
    const activeAnimeIdRef = useRef<string | null>(activeAnime?.id ?? null);
    const slideChangedRef = useRef(slideChanged);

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

    const lockTransition = useCallback(() => {
        locked.current = true;
        if (unlockTimer.current) window.clearTimeout(unlockTimer.current);
        unlockTimer.current = window.setTimeout(() => {
            locked.current = false;
            unlockTimer.current = null;
        }, TRANSITION_LOCK_MS);
    }, []);

    const clearBgAnimation = useCallback(() => {
        bgTimelineRef.current?.cancel();
        bgTimelineRef.current = null;
        clearInlineMotionStyles(outgoingBgRef.current);
        clearInlineMotionStyles(incomingBgRef.current);
    }, []);

    const clearTextAnimation = useCallback(() => {
        textTimelineRef.current?.cancel();
        textTimelineRef.current = null;
        logoAnimRef.current?.cancel();
        logoAnimRef.current = null;
        clearInlineMotionStyles(logoImgRef.current);

        const root = heroRef.current;
        if (root) {
            root
                .querySelectorAll<HTMLElement>(
                    ".anime-hero-meta, .anime-hero-genres, .anime-hero-counter-num, .anime-hero-actions button"
                )
                .forEach(clearInlineMotionStyles);
        }
    }, []);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
            if (unlockTimer.current) window.clearTimeout(unlockTimer.current);
            clearBgAnimation();
            clearTextAnimation();
        };
    }, [clearBgAnimation, clearTextAnimation]);

    useEffect(() => {
        safeActiveIndexRef.current = safeActiveIndex;
        eligibleAnimeRef.current = eligibleAnime;
        activeAnimeIdRef.current = activeAnime?.id ?? null;
        slideChangedRef.current = slideChanged;
    }, [safeActiveIndex, eligibleAnime, activeAnime?.id, slideChanged]);

    const renderRadius = Math.min(
        RENDER_RADIUS,
        Math.max(1, Math.floor((total - 1) / 2))
    );

    const wrap = useCallback(
        (i: number) => (total > 0 ? ((i % total) + total) % total : 0),
        [total]
    );

    /** Signed shortest offset of card `i` from a reference index. */
    const circularOffsetFrom = useCallback(
        (i: number, fromIndex: number) => {
            if (total === 0) return 0;
            let o = i - fromIndex;
            if (o > total / 2) o -= total;
            if (o < -total / 2) o += total;
            return o;
        },
        [total]
    );

    const circularOffset = (i: number) =>
        circularOffsetFrom(i, safeActiveIndex);

    const commitSlideTo = useCallback(
        (targetIndex: number) => {
            if (total === 0) return;
            const nextIndex = wrap(targetIndex);
            const currentIndex = safeActiveIndexRef.current;
            const targetItem = eligibleAnimeRef.current[nextIndex];
            if (!targetItem) return;

            const delta = circularOffsetFrom(nextIndex, currentIndex);
            slideDirectionRef.current = delta < 0 ? -1 : 1;

            const visibleBg = displayedBgRef.current;
            if (visibleBg && visibleBg.id !== targetItem.id) {
                setOutgoingBg(visibleBg);
            }

            if (nextIndex !== currentIndex) {
                setSlideChanged(true);
            }
            setActiveIndex(nextIndex);
            lockTransition();
        },
        [total, wrap, circularOffsetFrom, lockTransition]
    );

    // Auto-advance, paused while the pointer is down on the carousel or a
    // click/tap-triggered transition is still animating. Uses refs synced via
    // effects so this one persistent interval — set up once per `total` —
    // never closes over stale slide or background state.
    useEffect(() => {
        if (total < 2) return;
        if (
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
            return;
        }

        const id = window.setInterval(() => {
            if (pointerId.current !== null || locked.current) return;
            commitSlideTo(safeActiveIndexRef.current + 1);
        }, 8000);

        return () => window.clearInterval(id);
    }, [total, commitSlideTo]);

    const goTo = (i: number) => {
        if (locked.current || total === 0) return;
        commitSlideTo(i);
    };

    const next = () => goTo(safeActiveIndex + 1);
    const prev = () => goTo(safeActiveIndex - 1);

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
        const clamped = Math.max(-limit, Math.min(limit, dx / DRAG_STEP));
        dragUnitsRef.current = clamped;
        setDragUnits(clamped);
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
            dragUnitsRef.current = 0;
            setDragUnits(0);
            return;
        }

        // Snap to the card closest to centre using the live ref so fast pointerup never reads stale state.
        const steps = Math.round(dragUnitsRef.current);
        dragUnitsRef.current = 0;
        setDragUnits(0);
        if (steps !== 0) goTo(safeActiveIndex - steps);
    };

    const isHeroReady = total > 0;
    const activeAnimeId = activeAnime?.id ?? null;
    const primaryBgUrl = activeAnime
        ? activeAnime.banner || activeAnime.poster
        : "";
    const fallbackBgUrl =
        activeAnime?.banner &&
        activeAnime?.poster &&
        activeAnime.banner !== activeAnime.poster
            ? activeAnime.poster
            : null;
    const resolvedBgUrl =
        activeAnimeId && fallbackBgIds.has(activeAnimeId) && fallbackBgUrl
            ? fallbackBgUrl
            : primaryBgUrl;

    const waitingForLogoIdRef = useRef<string | null>(null);
    const prevSlideTextIdRef = useRef<string | null>(null);
    const prevSlideBgKeyRef = useRef<string | null>(null);

    // Adjacent (±1) preloaded items, enabled only after initial LCP settles.
    const adjacentItems = useMemo(() => {
        if (!preloadAdjacent || total < 2) return [];
        const nextIdx = (safeActiveIndex + 1) % total;
        const prevIdx = (safeActiveIndex - 1 + total) % total;
        const indices = nextIdx === prevIdx ? [nextIdx] : [nextIdx, prevIdx];
        return indices
            .map((idx) => eligibleAnime[idx])
            .filter((item): item is Anime => Boolean(item));
    }, [preloadAdjacent, total, safeActiveIndex, eligibleAnime]);

    // Enable ±1 preloading lazily after initial hero mount so LCP is never delayed.
    useEffect(() => {
        if (!isHeroReady || preloadAdjacent) return;

        let cancelled = false;
        const enable = () => {
            if (!cancelled) setPreloadAdjacent(true);
        };

        if (typeof window.requestIdleCallback === "function") {
            const idleId = window.requestIdleCallback(enable, { timeout: 900 });
            return () => {
                cancelled = true;
                window.cancelIdleCallback(idleId);
            };
        }

        const timer = globalThis.setTimeout(enable, 650);
        return () => {
            cancelled = true;
            globalThis.clearTimeout(timer);
        };
    }, [isHeroReady, preloadAdjacent]);

    // Deduplicated preloading of ±1 background artwork into browser + decode cache.
    useEffect(() => {
        if (!preloadAdjacent || adjacentItems.length === 0) return;

        for (const item of adjacentItems) {
            const bgUrl = item.banner || item.poster;
            if (!bgUrl || preloadedBgUrlsRef.current.has(bgUrl)) continue;
            preloadedBgUrlsRef.current.add(bgUrl);

            const img = new window.Image();
            img.decoding = "async";
            img.onload = () => {
                const finish = () => {
                    if (isMountedRef.current && img.naturalWidth > 0) {
                        decodedBgUrlsRef.current.add(bgUrl);
                    }
                };
                if (typeof img.decode === "function") {
                    img.decode().then(finish, finish);
                } else {
                    finish();
                }
            };
            img.src = bgUrl;
        }
    }, [preloadAdjacent, adjacentItems]);

    // Run restrained editorial entrance once per hero mount when real data is ready.
    // Carousel cards and interactive pointer transforms remain strictly CSS-driven.
    useEffect(() => {
        if (!isHeroReady || !heroRef.current || hasAnimatedEntranceRef.current) {
            return;
        }

        const scope = createScope({
            root: heroRef,
            mediaQueries: {
                reduceMotion: "(prefers-reduced-motion: reduce)",
            },
        }).add((self) => {
            if (self?.matches.reduceMotion) {
                hasAnimatedEntranceRef.current = true;
                return;
            }

            if (hasAnimatedEntranceRef.current) {
                return;
            }

            utils.set(".anime-hero-background--initial", { opacity: 0, scale: 1.07 });
            utils.set(".anime-hero-counter", { opacity: 0 });
            utils.set(".anime-hero-logo", { opacity: 0, y: 14 });
            utils.set(".anime-hero-meta, .anime-hero-genres", { opacity: 0, y: 10 });
            utils.set(".anime-hero-actions button", { opacity: 0, y: 10 });

            createTimeline({
                defaults: {
                    ease: "out(3)",
                },
                onComplete: () => {
                    hasAnimatedEntranceRef.current = true;
                },
            })
                .add(
                    ".anime-hero-background--initial",
                    {
                        opacity: [0, 1],
                        scale: [1.07, 1.04],
                        duration: 750,
                    },
                    0
                )
                .add(
                    ".anime-hero-counter",
                    {
                        opacity: [0, 1],
                        duration: 450,
                    },
                    140
                )
                .add(
                    ".anime-hero-logo",
                    {
                        opacity: [0, 1],
                        y: [14, 0],
                        duration: 580,
                    },
                    200
                )
                .add(
                    ".anime-hero-meta, .anime-hero-genres",
                    {
                        opacity: [0, 1],
                        y: [10, 0],
                        duration: 480,
                        delay: stagger(80),
                    },
                    340
                )
                .add(
                    ".anime-hero-actions button",
                    {
                        opacity: [0, 1],
                        y: [10, 0],
                        duration: 460,
                        delay: stagger(90),
                    },
                    500
                );
        });

        entranceScopeRef.current = scope;

        return () => {
            scope.revert();
            if (entranceScopeRef.current === scope) {
                entranceScopeRef.current = null;
            }
        };
    }, [isHeroReady]);

    // Seed displayedBgRef if initial image finished loading from browser cache before mount listeners.
    useEffect(() => {
        if (slideChanged || !activeAnimeId || !resolvedBgUrl) return;
        const img = initialBgImgRef.current;
        if (!img || !img.complete) return;

        if (img.naturalWidth > 0) {
            decodedBgUrlsRef.current.add(resolvedBgUrl);
            displayedBgRef.current = { id: activeAnimeId, url: resolvedBgUrl };
        } else if (fallbackBgUrl && resolvedBgUrl !== fallbackBgUrl) {
            Promise.resolve().then(() => {
                if (isMountedRef.current) {
                    setFallbackBgIds((prevSet) => {
                        const nextSet = new Set(prevSet);
                        nextSet.add(activeAnimeId);
                        return nextSet;
                    });
                }
            });
        }
    }, [slideChanged, activeAnimeId, resolvedBgUrl, fallbackBgUrl]);

    // Phase 4: Coordinated editorial text, logo, genre, and counter transition on slide changes.
    useLayoutEffect(() => {
        if (!slideChanged || !activeAnimeId || !heroRef.current) return;
        if (prevSlideTextIdRef.current === activeAnimeId) return;
        prevSlideTextIdRef.current = activeAnimeId;

        if (entranceScopeRef.current && !hasAnimatedEntranceRef.current) {
            entranceScopeRef.current.revert();
            entranceScopeRef.current = null;
            hasAnimatedEntranceRef.current = true;
        }

        clearTextAnimation();
        waitingForLogoIdRef.current = null;

        if (isReducedMotion()) {
            return;
        }

        const root = heroRef.current;
        const counterNums = root.querySelectorAll<HTMLElement>(".anime-hero-counter-num");
        const metaEl = root.querySelector<HTMLElement>(".anime-hero-meta");
        const genresEl = root.querySelector<HTMLElement>(".anime-hero-genres");
        const logoEl = logoImgRef.current;

        const logoReadyNow = Boolean(logoEl && logoEl.complete && logoEl.naturalWidth > 0);
        if (logoEl && !logoReadyNow) {
            waitingForLogoIdRef.current = activeAnimeId;
            utils.set(logoEl, { opacity: 0, y: 12, scale: 0.985 });
        }

        const tl = createTimeline({
            defaults: { ease: "out(3)" },
            onComplete: () => {
                if (textTimelineRef.current === tl) {
                    textTimelineRef.current = null;
                    counterNums.forEach(clearInlineMotionStyles);
                    clearInlineMotionStyles(metaEl);
                    clearInlineMotionStyles(genresEl);
                    if (logoReadyNow) {
                        clearInlineMotionStyles(logoEl);
                    }
                }
            },
        });

        if (counterNums.length > 0) {
            tl.add(
                counterNums,
                {
                    opacity: [0.45, 1],
                    y: [-4, 0],
                    duration: 220,
                    ease: "out(2)",
                },
                0
            );
        }

        if (metaEl) {
            utils.set(metaEl, { opacity: 0, y: 8 });
            tl.add(
                metaEl,
                {
                    opacity: [0, 1],
                    y: [8, 0],
                    duration: 340,
                },
                50
            );
        }

        if (logoEl && logoReadyNow) {
            utils.set(logoEl, { opacity: 0, y: 12, scale: 0.985 });
            tl.add(
                logoEl,
                {
                    opacity: [0, 1],
                    y: [12, 0],
                    scale: [0.985, 1],
                    duration: 420,
                },
                100
            );
        }

        if (genresEl) {
            utils.set(genresEl, { opacity: 0, y: 6 });
            tl.add(
                genresEl,
                {
                    opacity: [0, 1],
                    y: [6, 0],
                    duration: 340,
                },
                150
            );
        }

        textTimelineRef.current = tl;
    }, [slideChanged, activeAnimeId, clearTextAnimation]);

    const handleSlideLogoLoad = useCallback((loadedAnimeId: string) => {
        if (waitingForLogoIdRef.current !== loadedAnimeId) return;
        waitingForLogoIdRef.current = null;

        const logoEl = logoImgRef.current;
        if (!logoEl || activeAnimeIdRef.current !== loadedAnimeId) return;

        if (!slideChangedRef.current || isReducedMotion()) {
            clearInlineMotionStyles(logoEl);
            return;
        }

        logoAnimRef.current?.cancel();
        const anim = animate(logoEl, {
            opacity: [0, 1],
            y: [12, 0],
            scale: [0.985, 1],
            duration: 360,
            ease: "out(3)",
            onComplete: () => {
                if (logoAnimRef.current === anim) {
                    logoAnimRef.current = null;
                    clearInlineMotionStyles(logoEl);
                }
            },
        });
        logoAnimRef.current = anim;
    }, []);

    // Phase 4: Incoming background decode verification + dual-layer directional crossfade.
    useLayoutEffect(() => {
        if (!slideChanged || !activeAnimeId || !resolvedBgUrl) return;
        const bgKey = `${activeAnimeId}:${resolvedBgUrl}`;
        if (prevSlideBgKeyRef.current === bgKey) return;
        prevSlideBgKeyRef.current = bgKey;

        const seq = ++bgSeqRef.current;
        clearBgAnimation();

        const container = incomingBgRef.current;
        const imgEl = incomingBgImgRef.current;
        if (!container || !imgEl) return;

        delete container.dataset.bgReady;

        let cleanedUp = false;

        const startCrossfade = () => {
            if (cleanedUp || seq !== bgSeqRef.current || !isMountedRef.current) {
                return;
            }
            const liveIncoming = incomingBgRef.current;
            const liveOutgoing = outgoingBgRef.current;
            if (!liveIncoming || !incomingBgImgRef.current) return;

            decodedBgUrlsRef.current.add(resolvedBgUrl);
            displayedBgRef.current = { id: activeAnimeId, url: resolvedBgUrl };
            liveIncoming.dataset.bgReady = "true";

            if (isReducedMotion()) {
                clearInlineMotionStyles(liveIncoming);
                clearInlineMotionStyles(liveOutgoing);
                setOutgoingBg(null);
                return;
            }

            const dir = slideDirectionRef.current;
            utils.set(liveIncoming, {
                opacity: 0,
                scale: 1.07,
                x: dir * 20,
            });

            const tl = createTimeline({
                onComplete: () => {
                    if (bgTimelineRef.current === tl) {
                        bgTimelineRef.current = null;
                        clearInlineMotionStyles(liveIncoming);
                        clearInlineMotionStyles(liveOutgoing);
                        if (seq === bgSeqRef.current && isMountedRef.current) {
                            setOutgoingBg(null);
                        }
                    }
                },
            });

            if (liveOutgoing) {
                tl.add(
                    liveOutgoing,
                    {
                        opacity: [1, 0],
                        scale: [1.04, 1.015],
                        x: [0, -dir * 16],
                        duration: 560,
                        ease: "out(2)",
                    },
                    0
                );
            }

            tl.add(
                liveIncoming,
                {
                    opacity: [0, 1],
                    scale: [1.07, 1.04],
                    x: [dir * 20, 0],
                    duration: 660,
                    ease: "out(3)",
                },
                0
            );

            bgTimelineRef.current = tl;
        };

        const handleError = () => {
            if (cleanedUp || seq !== bgSeqRef.current || !isMountedRef.current) {
                return;
            }
            if (fallbackBgUrl && resolvedBgUrl !== fallbackBgUrl) {
                setFallbackBgIds((prevSet) => {
                    if (prevSet.has(activeAnimeId)) return prevSet;
                    const nextSet = new Set(prevSet);
                    nextSet.add(activeAnimeId);
                    return nextSet;
                });
            }
            // If both primary and fallback fail, outgoingBg remains visible underneath.
        };

        const decodeAndStart = () => {
            if (cleanedUp || seq !== bgSeqRef.current) return;
            if (typeof imgEl.decode === "function") {
                imgEl.decode().then(startCrossfade, startCrossfade);
            } else {
                startCrossfade();
            }
        };

        if (decodedBgUrlsRef.current.has(resolvedBgUrl) && imgEl.complete && imgEl.naturalWidth > 0) {
            startCrossfade();
            return () => {
                cleanedUp = true;
            };
        }

        if (imgEl.complete) {
            if (imgEl.naturalWidth > 0) {
                decodeAndStart();
            } else {
                Promise.resolve().then(handleError);
            }
            return () => {
                cleanedUp = true;
            };
        }

        imgEl.addEventListener("load", decodeAndStart, { once: true });
        imgEl.addEventListener("error", handleError, { once: true });

        return () => {
            cleanedUp = true;
            imgEl.removeEventListener("load", decodeAndStart);
            imgEl.removeEventListener("error", handleError);
        };
    }, [slideChanged, activeAnimeId, resolvedBgUrl, fallbackBgUrl, clearBgAnimation]);

    // Respond cleanly if reduced-motion preference turns on mid-transition.
    useEffect(() => {
        if (typeof window === "undefined" || !window.matchMedia) return;
        const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
        const handleChange = (e: MediaQueryListEvent) => {
            if (!e.matches) return;
            clearBgAnimation();
            clearTextAnimation();
            if (incomingBgRef.current && incomingBgRef.current.dataset.bgReady === "true") {
                setOutgoingBg(null);
            }
        };
        mql.addEventListener?.("change", handleChange);
        return () => {
            mql.removeEventListener?.("change", handleChange);
        };
    }, [clearBgAnimation, clearTextAnimation]);

    if (total === 0 || !activeAnime) {
        return <AnimeHeroSkeleton />;
    }

    const genres = activeAnime.genres?.slice(0, 4) ?? [];

    return (
        <section ref={heroRef} className="anime-hero">
            {/* Background layers (AniList banner via TMDB, else AniList poster) */}
            {!slideChanged ? (
                <div
                    key={`initial-${activeAnime.id}`}
                    className="anime-hero-background anime-hero-background--initial"
                >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        ref={initialBgImgRef}
                        src={resolvedBgUrl}
                        alt=""
                        className="anime-hero-background-img"
                        draggable={false}
                        fetchPriority="high"
                        loading="eager"
                        decoding="async"
                        onLoad={() => {
                            if (resolvedBgUrl) {
                                decodedBgUrlsRef.current.add(resolvedBgUrl);
                                displayedBgRef.current = {
                                    id: activeAnime.id,
                                    url: resolvedBgUrl,
                                };
                            }
                        }}
                        onError={() => {
                            if (fallbackBgUrl && resolvedBgUrl !== fallbackBgUrl) {
                                setFallbackBgIds((prevSet) => {
                                    const nextSet = new Set(prevSet);
                                    nextSet.add(activeAnime.id);
                                    return nextSet;
                                });
                            }
                        }}
                    />
                </div>
            ) : (
                <>
                    {outgoingBg && outgoingBg.id !== activeAnime.id && (
                        <div
                            key={`out-${outgoingBg.id}`}
                            ref={outgoingBgRef}
                            className="anime-hero-background anime-hero-background--outgoing"
                        >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={outgoingBg.url}
                                alt=""
                                className="anime-hero-background-img"
                                draggable={false}
                                decoding="async"
                            />
                        </div>
                    )}
                    <div
                        key={`in-${activeAnime.id}`}
                        ref={incomingBgRef}
                        className="anime-hero-background anime-hero-background--incoming"
                    >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            ref={incomingBgImgRef}
                            src={resolvedBgUrl}
                            alt=""
                            className="anime-hero-background-img"
                            draggable={false}
                            decoding="async"
                        />
                    </div>
                </>
            )}

            {/* Post-LCP ±1 adjacent logo preloader */}
            {adjacentItems.map((item) => (
                <Image
                    key={`preload-logo-${item.id}`}
                    src={item.logo!}
                    alt=""
                    aria-hidden="true"
                    width={280}
                    height={84}
                    className="anime-hero-preload-logo"
                    loading="eager"
                    decoding="async"
                    unoptimized={item.logo!.endsWith(".svg")}
                />
            ))}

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
                    key={activeAnime.id}
                    ref={logoImgRef}
                    src={activeAnime.logo!}
                    alt={activeAnime.title}
                    width={280}
                    height={84}
                    className="anime-hero-logo"
                    loading="eager"
                    decoding="async"
                    unoptimized={activeAnime.logo!.endsWith(".svg")}
                    onLoad={() => {
                        handleSlideLogoLoad(activeAnime.id);
                    }}
                    onError={() => {
                        if (activeAnime.logo) {
                            const brokenUrl = activeAnime.logo;
                            const visibleBg = displayedBgRef.current;
                            if (visibleBg) {
                                setOutgoingBg(visibleBg);
                            }
                            setSlideChanged(true);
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
