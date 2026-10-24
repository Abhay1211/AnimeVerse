"use client";

import {
    ChevronDown,
    ChevronRight,
    ChevronUp,
} from "lucide-react";
import { PROVIDERS } from "../ProviderModal";

export type DetailEpisode = {
    number: number;
    title: string | null;
    thumbnail: string | null;
};

export type AnimeDetailEpisodesTabProps = {
    episodes: DetailEpisode[];
    totalEpisodes?: number;
    canLoadMore?: boolean;
    canShowLess?: boolean;
    providerCount?: number;
    onSelectEpisode: (episodeNumber: number) => void;
    onLoadMore?: () => void;
    onShowLess?: () => void;
};

export default function AnimeDetailEpisodesTab({
    episodes,
    totalEpisodes,
    canLoadMore = false,
    canShowLess = false,
    providerCount = PROVIDERS.length,
    onSelectEpisode,
    onLoadMore,
    onShowLess,
}: AnimeDetailEpisodesTabProps) {
    const isZeroEpisodes =
        totalEpisodes !== undefined
            ? totalEpisodes === 0
            : episodes.length === 0;

    return (
        <div className="mt-6 pb-28">
            {isZeroEpisodes ? (
                <p className="py-12 text-center font-mono text-[13px] text-white/40">
                    No episodes available yet.
                </p>
            ) : (
                <>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {episodes.map((episode) => {
                            const heading = episode.title
                                ? `Episode ${episode.number} - ${episode.title}`
                                : `Episode ${episode.number}`;

                            return (
                                <button
                                    key={episode.number}
                                    type="button"
                                    title={heading}
                                    className="latest-episode-card w-full cursor-pointer appearance-none p-0 text-left"
                                    onClick={() =>
                                        onSelectEpisode(episode.number)
                                    }
                                >
                                    {episode.thumbnail && (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            className="latest-episode-card-bg"
                                            src={episode.thumbnail}
                                            alt=""
                                            loading="lazy"
                                            draggable={false}
                                        />
                                    )}

                                    <div className="latest-episode-card-shade" />

                                    <div className="latest-episode-card-body">
                                        <p className="latest-episode-card-title">
                                            <span>{heading}</span>
                                            <ChevronRight
                                                size={14}
                                                aria-hidden="true"
                                            />
                                        </p>

                                        <p className="latest-episode-card-sub">
                                            Episode {episode.number}
                                            <span> · </span>
                                            English Sub
                                        </p>

                                        {episode.title && (
                                            <p className="latest-episode-card-native">
                                                {episode.title}
                                            </p>
                                        )}
                                    </div>

                                    <div className="latest-episode-card-pills">
                                        <span className="latest-episode-pill">
                                            {providerCount}{" "}
                                            {providerCount === 1
                                                ? "Provider"
                                                : "Providers"}
                                        </span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {(canLoadMore || canShowLess) && (
                        <div className="mt-4 flex justify-center gap-3">
                            {canLoadMore && (
                                <button
                                    type="button"
                                    className="latest-episodes-toggle"
                                    onClick={onLoadMore}
                                >
                                    <ChevronDown
                                        size={13}
                                        aria-hidden="true"
                                    />
                                    LOAD MORE
                                </button>
                            )}

                            {canShowLess && (
                                <button
                                    type="button"
                                    className="latest-episodes-toggle"
                                    onClick={onShowLess}
                                >
                                    <ChevronUp
                                        size={13}
                                        aria-hidden="true"
                                    />
                                    SHOW LESS
                                </button>
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
