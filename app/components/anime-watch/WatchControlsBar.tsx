"use client";

import { SlidersHorizontal } from "lucide-react";
import type { AudioType, WatchProvider } from "../../hooks/useWatchSources";
import { watchPill } from "../watchUi";

export type WatchControlsBarProps = {
    type: AudioType;
    selectedProvider: string | null;
    servers: WatchProvider[];
    hasPrev?: boolean;
    hasNext?: boolean;
    isMovie?: boolean;
    onSelectType: (type: AudioType) => void;
    onSelectProvider: (providerId: string) => void;
    onPrevEpisode?: () => void;
    onNextEpisode?: () => void;
};

export default function WatchControlsBar({
    type,
    selectedProvider,
    servers,
    onSelectType,
    onSelectProvider,
}: WatchControlsBarProps) {
    return (
        <section
            aria-label="Audio and server controls"
            className="rounded-xl border border-[#2e2720] bg-[#171411] p-3 sm:p-3.5"
        >
            {/* Header label */}
            <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[#2e2720]">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#f5f0e8]">
                    <SlidersHorizontal size={13} className="text-[#c29b68] shrink-0" />
                    <span>Playback Source</span>
                </div>

                <div className="text-xs text-[#a89f91]">
                    Active:{" "}
                    <span className="font-mono text-[11px] font-semibold text-[#c29b68]">
                        {selectedProvider ?? "Auto"}
                    </span>{" "}
                    ·{" "}
                    <span className="font-mono text-[11px] font-semibold text-[#f5f0e8]">
                        {type === "dub" ? "DUB" : "SUB"}
                    </span>
                </div>
            </div>

            {/* Control groups: separated and responsive without compressed pills */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6 sm:divide-x sm:divide-[#2e2720]">
                {/* Audio Group */}
                <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
                    <span className="font-mono text-[11px] font-medium tracking-wide text-[#6e665b] sm:mr-1 shrink-0">
                        Audio
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => onSelectType("sub")}
                            aria-pressed={type === "sub"}
                            className={`min-h-[36px] px-3.5 py-1.5 flex items-center justify-center whitespace-nowrap ${watchPill(
                                type === "sub"
                            )}`}
                        >
                            English Sub
                        </button>

                        <button
                            type="button"
                            onClick={() => onSelectType("dub")}
                            aria-pressed={type === "dub"}
                            className={`min-h-[36px] px-3.5 py-1.5 flex items-center justify-center whitespace-nowrap ${watchPill(
                                type === "dub"
                            )}`}
                        >
                            English Dub
                        </button>
                    </div>
                </div>

                {/* Servers Group */}
                {servers.length > 0 && (
                    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:pl-6">
                        <span className="font-mono text-[11px] font-medium tracking-wide text-[#6e665b] sm:mr-1 shrink-0">
                            Servers
                        </span>

                        <div className="flex flex-wrap items-center gap-2">
                            {servers.map((server) => {
                                const isSelected = server.id === selectedProvider;
                                return (
                                    <button
                                        key={server.id}
                                        type="button"
                                        onClick={() => onSelectProvider(server.id)}
                                        aria-pressed={isSelected}
                                        className={`min-h-[36px] px-3.5 py-1.5 flex items-center justify-center whitespace-nowrap ${watchPill(
                                            isSelected
                                        )}`}
                                    >
                                        {server.name}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}
