"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { Anime } from "../data/anime";
import { seedAnimePreview } from "./anime-detail/AnimeArchiveLoader";
import {
    Flame,
    CalendarDays,
    Clock3,
} from "lucide-react";

const TOP_LIMIT = 10;

type Period = "day" | "week" | "month";

type TopTenProps = {
    day: Anime[];
    week: Anime[];
    month: Anime[];
};

export default function TopTen({
    day,
    week,
    month,
}: TopTenProps) {
    const [period, setPeriod] = useState<Period>("day");

    const rankings = {
        day,
        week,
        month,
    };

    const anime = rankings[period].slice(0, TOP_LIMIT);

    const selectPeriod = (nextPeriod: Period) => {
        setPeriod(nextPeriod);
    };

    return (
        <section className="top-ten-section">
            <div className="top-ten-container">
                <span className="top-ten-corner top-ten-corner-tl" aria-hidden="true">+</span>
                <span className="top-ten-corner top-ten-corner-tr" aria-hidden="true">+</span>
                <span className="top-ten-corner top-ten-corner-bl" aria-hidden="true">+</span>
                <span className="top-ten-corner top-ten-corner-br" aria-hidden="true">+</span>

                <div className="top-ten-header">
                    <div className="top-ten-heading">
                        <span className="top-ten-label">RANKINGS</span>
                        <h2>
                            TOP <span className="top-ten-number">010</span>
                        </h2>
                    </div>

                    <div className="top-ten-tabs-wrapper">
                        <div className="top-ten-tabs">
                            <button
                                type="button"
                                className={period === "day" ? "active" : ""}
                                onClick={() => selectPeriod("day")}
                            >
                                <Flame size={11} strokeWidth={2} />
                                DAY
                            </button>

                            <button
                                type="button"
                                className={period === "week" ? "active" : ""}
                                onClick={() => selectPeriod("week")}
                            >
                                <CalendarDays size={11} strokeWidth={2} />
                                WEEK
                            </button>

                            <button
                                type="button"
                                className={period === "month" ? "active" : ""}
                                onClick={() => selectPeriod("month")}
                            >
                                <Clock3 size={11} strokeWidth={2} />
                                MONTH
                            </button>
                        </div>

                        <p className="top-ten-ranked-label">
                            TOP RANKED ANIME
                        </p>
                    </div>
                </div>

                <div className="top-ten-grid">
                    {anime.map((item, index) => {
                        const animeWithTvInfo = item as Anime & {
                            tvInfo?: {
                                eps?: number | null;
                                showType?: string | null;
                            };
                        };

                        const rankNum = String(index + 1).padStart(2, "0");

                        return (
                            <Link
                                key={item.id}
                                href={`/anime/${item.id}`}
                                className="top-ten-card"
                                onClick={() => {
                                    seedAnimePreview({
                                        id: item.id,
                                        title: item.title,
                                        poster: item.poster,
                                    });
                                }}
                            >
                                <Image
                                    src={item.poster}
                                    alt={item.title || ""}
                                    fill
                                    sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                                    className="top-ten-card-background"
                                    loading="lazy"
                                />

                                <div className="top-ten-card-overlay" />

                                <div className="top-ten-card-rank">
                                    <span>RNK</span>
                                    <strong>{rankNum}</strong>
                                </div>

                                <div className="top-ten-card-content">
                                    <span className="top-ten-card-category">
                                        $ CAT /TOP10/{rankNum}
                                    </span>

                                    <h3>{item.title}</h3>
                                </div>

                                <span className="top-ten-card-episode">
                                    {animeWithTvInfo.tvInfo?.eps
                                        ? `EP ${animeWithTvInfo.tvInfo.eps}`
                                        : animeWithTvInfo.tvInfo?.showType || "TV"}
                                </span>
                            </Link>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
