"use client";

import type { AudioType, WatchProvider } from "../../hooks/useWatchSources";
import {
    watchMutedLabel,
    watchPill,
    watchSectionHeading,
} from "../watchUi";

function Chevron({
    direction,
}: {
    direction: "left" | "right";
}) {
    return (
        <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {direction === "left" ? (
                <path d="m15 18-6-6 6-6" />
            ) : (
                <path d="m9 18 6-6-6-6" />
            )}
        </svg>
    );
}

const pill = (active: boolean) => watchPill(active);

const navButton =
    "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 font-mono text-xs font-medium text-white/75 transition hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-25 disabled:hover:border-white/10 disabled:hover:text-white/75 whitespace-nowrap shrink-0";

export type WatchControlsBarProps = {
    type: AudioType;
    selectedProvider: string | null;
    servers: WatchProvider[];
    hasPrev: boolean;
    hasNext: boolean;
    isMovie: boolean;
    onSelectType: (type: AudioType) => void;
    onSelectProvider: (providerId: string) => void;
    onPrevEpisode: () => void;
    onNextEpisode: () => void;
};

export default function WatchControlsBar({
    type,
    selectedProvider,
    servers,
    hasPrev,
    hasNext,
    isMovie,
    onSelectType,
    onSelectProvider,
    onPrevEpisode,
    onNextEpisode,
}: WatchControlsBarProps) {
    return (
        <section className="mt-4 space-y-3">
            <h3 className={watchSectionHeading}>
                Video Hosts
            </h3>

            {/* Audio, Servers, and Episodes controls in ONE horizontal row on desktop */}
            <div className="flex w-full max-w-full items-center gap-x-2.5 sm:gap-x-3 gap-y-2.5 flex-wrap lg:flex-nowrap overflow-x-auto pb-0.5">
                {/* Audio */}
                <div className="flex shrink-0 items-center gap-1.5">
                    <span
                        className={`mr-1 shrink-0 ${watchMutedLabel}`}
                    >
                        AUDIO
                    </span>

                    <button
                        type="button"
                        onClick={() => onSelectType("sub")}
                        aria-pressed={type === "sub"}
                        className={`whitespace-nowrap ${pill(type === "sub")}`}
                    >
                        English Sub
                    </button>

                    <button
                        type="button"
                        onClick={() => onSelectType("dub")}
                        aria-pressed={type === "dub"}
                        className={`whitespace-nowrap ${pill(type === "dub")}`}
                    >
                        English Dub
                    </button>
                </div>

                {/* Servers */}
                {servers.length > 0 && (
                    <>
                        <span
                            aria-hidden="true"
                            className="hidden sm:block h-5 w-px shrink-0 bg-white/20 select-none"
                        />

                        <div className="flex shrink-0 items-center gap-1.5">
                            <span
                                className={`mr-1 shrink-0 ${watchMutedLabel}`}
                            >
                                SERVERS
                            </span>

                            {servers.map((server) => (
                                <button
                                    key={server.id}
                                    type="button"
                                    onClick={() =>
                                        onSelectProvider(
                                            server.id
                                        )
                                    }
                                    aria-pressed={
                                        server.id ===
                                        selectedProvider
                                    }
                                    className={`shrink-0 whitespace-nowrap ${pill(
                                        server.id ===
                                            selectedProvider
                                    )}`}
                                >
                                    {server.name}
                                </button>
                            ))}
                        </div>
                    </>
                )}

                {/* Episodes */}
                {!isMovie && (
                    <>
                        <span
                            aria-hidden="true"
                            className="hidden sm:block h-5 w-px shrink-0 bg-white/20 select-none"
                        />

                        <div className="flex shrink-0 items-center gap-1.5">
                            <span
                                className={`mr-1 shrink-0 ${watchMutedLabel}`}
                            >
                                EPISODES
                            </span>

                            <button
                                type="button"
                                onClick={onPrevEpisode}
                                disabled={!hasPrev}
                                className={navButton}
                            >
                                <Chevron direction="left" />
                                Previous Episode
                            </button>

                            <button
                                type="button"
                                onClick={onNextEpisode}
                                disabled={!hasNext}
                                className={navButton}
                            >
                                Next Episode
                                <Chevron direction="right" />
                            </button>
                        </div>
                    </>
                )}
            </div>
        </section>
    );
}
