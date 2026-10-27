"use client";

import { ChevronLeft, ChevronRight, RotateCw } from "lucide-react";
import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";

import AnimeNavbar from "../components/AnimeNavbar";
import type { ScheduleItem, ScheduleResponse } from "../lib/schedule";

type FetchState =
    | { status: "loading"; items: ScheduleItem[] }
    | { status: "ready"; items: ScheduleItem[] }
    | { status: "error"; items: ScheduleItem[] };

const WEEKDAY_FORMATTER = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
});

function startOfWeek(date: Date): Date {
    const next = new Date(date);
    const mondayOffset = (next.getDay() + 6) % 7;
    next.setDate(next.getDate() - mondayOffset);
    next.setHours(0, 0, 0, 0);
    return next;
}

function addDays(date: Date, days: number): Date {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
}

function localDayKey(date: Date): string {
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function getReleaseKey(item: ScheduleItem): string {
    return item.id || `${item.animeId}-${item.episode ?? "release"}-${item.airingAt}`;
}

function formatWeekHeader(start: Date): string {
    const end = addDays(start, 6);
    const startMonth = start.toLocaleDateString(undefined, { month: "long" }).toUpperCase();
    const endMonth = end.toLocaleDateString(undefined, { month: "long" }).toUpperCase();
    const startYear = start.getFullYear();
    const endYear = end.getFullYear();

    if (startYear !== endYear) {
        return `${startMonth} ${startYear} — ${endMonth} ${endYear}`;
    }
    if (startMonth !== endMonth) {
        return `${startMonth} — ${endMonth} ${startYear}`;
    }
    return `${startMonth} ${startYear}`;
}

function countdownLabel(airingAt: number, now: number): string {
    const delta = airingAt * 1000 - now;
    if (delta <= 0) return "AIRED";

    const totalMinutes = Math.ceil(delta / 60000);
    if (totalMinutes < 60) return `IN ${totalMinutes} MIN`;

    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `IN ${hours}H${minutes ? ` ${minutes}M` : ""}`;
}

function NextReleaseCountdown({ airingAt, now }: { airingAt: number; now: number }) {
    const delta = Math.max(0, airingAt * 1000 - now);
    const hours = Math.floor(delta / 3_600_000);
    const minutes = Math.floor((delta % 3_600_000) / 60_000);
    const seconds = Math.floor((delta % 60_000) / 1000);

    if (delta === 0) return <strong className="schedule-next-countdown">AIRING NOW</strong>;

    return (
        <strong className="schedule-next-countdown">
            IN {String(hours).padStart(2, "0")}:{String(minutes).padStart(2, "0")}:
            {String(seconds).padStart(2, "0")}
        </strong>
    );
}

const ReleaseCard = React.memo(function ReleaseCard({
    item,
    now,
}: {
    item: ScheduleItem;
    now: number;
}) {
    const isMovie = item.type === "MOVIE";
    const statusText = countdownLabel(item.airingAt, now);
    const isAired = item.airingAt * 1000 <= now;
    const isUrgent = !isAired && item.airingAt * 1000 - now < 3_600_000 * 2;

    return (
        <Link
            href={`/anime/${encodeURIComponent(item.animeId)}`}
            className={`schedule-release-card${isAired ? " is-aired" : isUrgent ? " is-urgent" : ""}`}
            title={item.title}
        >
            <div className="schedule-release-poster">
                {item.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.image} alt="" loading="lazy" decoding="async" />
                ) : (
                    <div className="schedule-no-poster" aria-hidden="true" />
                )}
            </div>
            <div className="schedule-release-copy">
                <strong className="schedule-release-title">{item.title}</strong>
                <div className="schedule-release-meta-row">
                    {!isMovie && item.episode ? (
                        <span className="schedule-ep-badge">EP {item.episode}</span>
                    ) : null}
                    <span className={`schedule-type-badge schedule-type-${item.type.toLowerCase()}`}>
                        {item.type}
                    </span>
                </div>
                <div className="schedule-release-time-row">
                    <time className="schedule-release-time">
                        {TIME_FORMATTER.format(new Date(item.airingAt * 1000))}
                    </time>
                    <span className="schedule-release-countdown">
                        {statusText}
                    </span>
                </div>
            </div>
        </Link>
    );
});

export default function SchedulePage() {
    const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
    const [reloadKey, setReloadKey] = useState(0);
    const [fetchState, setFetchState] = useState<FetchState>({ status: "loading", items: [] });
    const [now, setNow] = useState(() => Date.now());

    // Single centralized 1-second interval for live countdowns across the page
    useEffect(() => {
        const interval = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(interval);
    }, []);

    // Coarse 30-second timestamp for release card status labels to avoid per-second re-renders
    const coarseNow = useMemo(() => Math.floor(now / 30_000) * 30_000, [now]);

    // Keep track of the current schedule's next upcoming release across week navigation
    const [persistedCurrentNextRelease, setPersistedCurrentNextRelease] = useState<ScheduleItem | null>(null);

    useEffect(() => {
        const end = addDays(weekStart, 7);
        const startSeconds = Math.floor(weekStart.getTime() / 1000);
        const endSeconds = Math.floor(end.getTime() / 1000);
        const controller = new AbortController();

        fetch(`/api/anime/schedule?start=${startSeconds}&end=${endSeconds}`, {
            signal: controller.signal,
        })
            .then(async (response) => {
                const data = (await response.json()) as ScheduleResponse & { error?: string };
                if (!response.ok) throw new Error(data.error ?? "Unable to load release schedule.");

                const seen = new Set<string>();
                const uniqueItems: ScheduleItem[] = [];
                for (const item of data.items ?? []) {
                    const releaseKey = getReleaseKey(item);
                    if (!seen.has(releaseKey)) {
                        seen.add(releaseKey);
                        uniqueItems.push(item);
                    }
                }

                setFetchState({ status: "ready", items: uniqueItems });

                if (weekStart.getTime() === startOfWeek(new Date()).getTime()) {
                    const upcomingNow = uniqueItems
                        .filter((item) => item.airingAt * 1000 > Date.now())
                        .sort((a, b) => a.airingAt - b.airingAt);
                    if (upcomingNow.length > 0) {
                        setPersistedCurrentNextRelease(upcomingNow[0]);
                    }
                }
            })
            .catch((error: unknown) => {
                if (error && typeof error === "object" && "name" in error && error.name === "AbortError") return;
                setFetchState({ status: "error", items: [] });
            });

        return () => controller.abort();
    }, [weekStart, reloadKey]);

    const days = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)), [weekStart]);
    const currentWeekStart = useMemo(() => startOfWeek(new Date()), []);
    const isPastWeek = weekStart.getTime() < currentWeekStart.getTime();
    const isFutureWeek = weekStart.getTime() > currentWeekStart.getTime();
    const isCurrentWeek = weekStart.getTime() === currentWeekStart.getTime();
    const todayKey = localDayKey(new Date(now));

    const itemsByDay = useMemo(() => {
        const grouped = new Map<string, ScheduleItem[]>();
        const seen = new Set<string>();
        for (const item of fetchState.items) {
            const releaseKey = getReleaseKey(item);
            if (seen.has(releaseKey)) continue;
            seen.add(releaseKey);

            const dayKey = localDayKey(new Date(item.airingAt * 1000));
            const dayItems = grouped.get(dayKey) ?? [];
            dayItems.push(item);
            grouped.set(dayKey, dayItems);
        }
        return grouped;
    }, [fetchState.items]);

    const weekUpcoming = useMemo(() => {
        const seen = new Set<string>();
        const upcoming: ScheduleItem[] = [];
        for (const item of fetchState.items) {
            if (item.airingAt * 1000 <= now) continue;
            const releaseKey = getReleaseKey(item);
            if (seen.has(releaseKey)) continue;
            seen.add(releaseKey);
            upcoming.push(item);
        }
        return upcoming.sort((a, b) => a.airingAt - b.airingAt);
    }, [fetchState.items, now]);

    // Resolve the active next release relative to real time
    const activeNextRelease = isPastWeek
        ? (persistedCurrentNextRelease && persistedCurrentNextRelease.airingAt * 1000 > now
            ? persistedCurrentNextRelease
            : null)
        : (weekUpcoming[0] ?? null);

    const nextSectionLabel = isFutureWeek
        ? "NEXT RELEASE THIS WEEK"
        : isPastWeek
        ? "NEXT UPCOMING RELEASE"
        : "NEXT RELEASE";

    const upcomingSectionLabel = isFutureWeek
        ? "UPCOMING THIS WEEK"
        : isPastWeek
        ? "UPCOMING"
        : "UPCOMING";

    const goToday = () => setWeekStart(startOfWeek(new Date()));

    return (
        <>
            <AnimeNavbar />
            <main className="schedule-page">
                <header className="schedule-header">
                    <div className="schedule-header-text">
                        <span className="schedule-eyebrow">ANIMEVERSE</span>
                        <h1>RELEASE SCHEDULE</h1>
                        <p>Live anime broadcast times &amp; episode countdowns</p>
                    </div>
                    <div className="schedule-toolbar">
                        <div className="schedule-week-controls">
                            <button
                                type="button"
                                onClick={() => setWeekStart((date) => addDays(date, -7))}
                                aria-label="Previous week"
                                title="Previous week"
                            >
                                <ChevronLeft size={17} aria-hidden="true" />
                            </button>
                            <strong className="schedule-week-display">{formatWeekHeader(weekStart)}</strong>
                            <button
                                type="button"
                                onClick={() => setWeekStart((date) => addDays(date, 7))}
                                aria-label="Next week"
                                title="Next week"
                            >
                                <ChevronRight size={17} aria-hidden="true" />
                            </button>
                        </div>
                        <button
                            type="button"
                            className={`schedule-today-btn${isCurrentWeek ? " is-current" : ""}`}
                            onClick={goToday}
                            title="Jump to current week"
                        >
                            TODAY
                        </button>
                    </div>
                </header>

                {fetchState.status === "error" && (
                    <section className="schedule-message" role="alert">
                        <p>Unable to load release schedule.</p>
                        <button type="button" onClick={() => setReloadKey((key) => key + 1)}>
                            <RotateCw size={15} aria-hidden="true" /> Try again
                        </button>
                    </section>
                )}

                {fetchState.status === "loading" && fetchState.items.length === 0 && (
                    <div className="schedule-loading" aria-label="Loading release schedule">
                        <span /><span /><span /><span /><span /><span /><span />
                    </div>
                )}

                {fetchState.status !== "error" && (
                    <section className="schedule-week" aria-label="Release week">
                        {days.map((day) => {
                            const key = localDayKey(day);
                            const releases = itemsByDay.get(key) ?? [];
                            const isToday = key === todayKey;
                            return (
                                <section
                                    key={key}
                                    className={`schedule-day${isToday ? " schedule-day-today" : ""}`}
                                >
                                    <header className="schedule-day-header">
                                        <div className="schedule-day-info">
                                            <span className="schedule-day-name">
                                                {WEEKDAY_FORMATTER.format(day).toUpperCase()}
                                            </span>
                                            {isToday && <span className="schedule-today-pill">TODAY</span>}
                                        </div>
                                        <strong className="schedule-day-number">{day.getDate()}</strong>
                                    </header>
                                    <div className="schedule-day-releases">
                                        {releases.length > 0 ? (
                                            releases.map((item) => (
                                                <ReleaseCard key={getReleaseKey(item)} item={item} now={coarseNow} />
                                            ))
                                        ) : (
                                            <p className="schedule-day-empty">No releases</p>
                                        )}
                                    </div>
                                </section>
                            );
                        })}
                    </section>
                )}

                {fetchState.status === "ready" && fetchState.items.length === 0 && (
                    <p className="schedule-empty">No releases scheduled for this period.</p>
                )}

                <section className="schedule-next-section">
                    <div className="schedule-section-header">
                        <span className="schedule-section-label">{nextSectionLabel}</span>
                        {isPastWeek && (
                            <span className="schedule-past-note">From current week schedule</span>
                        )}
                    </div>
                    {activeNextRelease ? (
                        <Link
                            href={`/anime/${encodeURIComponent(activeNextRelease.animeId)}`}
                            className="schedule-next-card"
                        >
                            {activeNextRelease.image && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                    src={activeNextRelease.image}
                                    alt={activeNextRelease.title}
                                    className="schedule-next-backdrop"
                                />
                            )}
                            <div className="schedule-next-scrim" />
                            <div className="schedule-next-content">
                                <div className="schedule-next-eyebrow">
                                    <span className="schedule-pulse-dot" />
                                    <span>NEXT BROADCAST</span>
                                </div>
                                <strong className="schedule-next-title">{activeNextRelease.title}</strong>
                                <div className="schedule-next-meta">
                                    <span className="schedule-ep-badge">
                                        {activeNextRelease.type === "MOVIE"
                                            ? "MOVIE"
                                            : `EP ${activeNextRelease.episode ?? "—"}`}
                                    </span>
                                    <span className={`schedule-type-badge schedule-type-${activeNextRelease.type.toLowerCase()}`}>
                                        {activeNextRelease.type}
                                    </span>
                                    <time className="schedule-next-airtime">
                                        {TIME_FORMATTER.format(new Date(activeNextRelease.airingAt * 1000))}
                                    </time>
                                </div>
                                <NextReleaseCountdown airingAt={activeNextRelease.airingAt} now={now} />
                            </div>
                        </Link>
                    ) : isPastWeek ? (
                        <div className="schedule-past-banner">
                            <p>You are viewing past releases. Jump to today to see what airs next.</p>
                            <button type="button" className="schedule-today-btn" onClick={goToday}>
                                JUMP TO TODAY
                            </button>
                        </div>
                    ) : (
                        <p className="schedule-empty">No upcoming releases in this week.</p>
                    )}
                </section>

                <section className="schedule-upcoming">
                    <span className="schedule-section-label">{upcomingSectionLabel}</span>
                    {isPastWeek ? (
                        <p className="schedule-empty">All releases for this week have already aired.</p>
                    ) : (
                        <div className="schedule-upcoming-grid">
                            {weekUpcoming.slice(1, 7).map((item) => (
                                <ReleaseCard key={getReleaseKey(item)} item={item} now={coarseNow} />
                            ))}
                            {weekUpcoming.length <= 1 && fetchState.status === "ready" && (
                                <p className="schedule-empty">No additional releases scheduled.</p>
                            )}
                        </div>
                    )}
                </section>
            </main>
        </>
    );
}
