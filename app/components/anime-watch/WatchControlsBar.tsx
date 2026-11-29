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
    autoSkip?: boolean;
    autoPlayNext?: boolean;
    onSelectType: (type: AudioType) => void;
    onSelectProvider: (providerId: string) => void;
    onToggleAutoSkip?: () => void;
    onToggleAutoPlayNext?: () => void;
    onPrevEpisode?: () => void;
    onNextEpisode?: () => void;
};

export default function WatchControlsBar({
    type,
    selectedProvider,
    servers,
    autoSkip = true,
    autoPlayNext = true,
    onSelectType,
    onSelectProvider,
    onToggleAutoSkip,
    onToggleAutoPlayNext,
}: WatchControlsBarProps) {
    const isMegaPlay = selectedProvider === "megaplay";

    const autoSkipTitle = isMegaPlay
        ? autoSkip
            ? "Auto Skip Intro & Outro: Automatically skip both opening and ending sequences (MegaPlay native active)."
            : "Auto Skip Intro & Outro: Disabled (native manual Skip buttons display in player)."
        : "Auto Skip Intro & Outro: Automatically skip intros and outros when supported by the playback provider.";

    const autoPlayNextTitle =
        "Auto Play Next Episode: Automatically start the next episode when the current episode finishes.";

    return (
        <section
            aria-label="Audio, server, and playback controls"
            className="rounded-xl border border-[#2e2720] bg-[#171411] p-3 sm:p-3.5"
        >
            {/* Header label */}
            <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[#2e2720]">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#f5f0e8]">
                    <SlidersHorizontal size={13} className="text-[#c29b68] shrink-0" />
                    <span>Playback Source</span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#a89f91]">
                    <span>Active:</span>{" "}
                    <span className="font-mono text-[11px] font-semibold text-[#c29b68]">
                        {selectedProvider ?? "Auto"}
                    </span>{" "}
                    ·{" "}
                    <span className="font-mono text-[11px] font-semibold text-[#f5f0e8]">
                        {type === "dub" ? "DUB" : "SUB"}
                    </span>
                </div>
            </div>

            {/* Selection controls: Audio and Servers */}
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

            {/* Playback Preferences Area */}
            <div className="mt-3 pt-2.5 border-t border-[#2e2720] flex flex-col gap-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-y-2 gap-x-6">
                    <span className="font-mono text-[11px] font-medium tracking-wide text-[#6e665b] shrink-0">
                        Preferences
                    </span>

                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5">
                        {/* 1. Auto Skip Intro & Outro */}
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-[#f5f0e8] select-none">
                                Auto Skip Intro &amp; Outro
                            </span>
                            <button
                                type="button"
                                role="switch"
                                aria-checked={Boolean(autoSkip)}
                                onClick={onToggleAutoSkip}
                                title={autoSkipTitle}
                                aria-label="Toggle Auto Skip Intro & Outro"
                                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#c29b68] ${
                                    autoSkip
                                        ? "bg-[#c29b68] border-[#c29b68]"
                                        : "bg-[#1e1a16] border-[#2e2720]"
                                }`}
                            >
                                <span
                                    className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform duration-150 ${
                                        autoSkip
                                            ? "translate-x-4 bg-[#0f0d0b]"
                                            : "translate-x-0.5 bg-[#8c8273]"
                                    }`}
                                />
                            </button>
                            <span
                                className={`font-mono text-[10px] font-bold tracking-wider ${
                                    autoSkip ? "text-[#c29b68]" : "text-[#6e665b]"
                                }`}
                            >
                                {autoSkip ? "ON" : "OFF"}
                            </span>
                        </div>

                        {/* 2. Auto Play Next Episode */}
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-[#f5f0e8] select-none">
                                Auto Play Next Episode
                            </span>
                            <button
                                type="button"
                                role="switch"
                                aria-checked={Boolean(autoPlayNext)}
                                onClick={onToggleAutoPlayNext}
                                title={autoPlayNextTitle}
                                aria-label="Toggle Auto Play Next Episode"
                                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#c29b68] ${
                                    autoPlayNext
                                        ? "bg-[#c29b68] border-[#c29b68]"
                                        : "bg-[#1e1a16] border-[#2e2720]"
                                }`}
                            >
                                <span
                                    className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform duration-150 ${
                                        autoPlayNext
                                            ? "translate-x-4 bg-[#0f0d0b]"
                                            : "translate-x-0.5 bg-[#8c8273]"
                                    }`}
                                />
                            </button>
                            <span
                                className={`font-mono text-[10px] font-bold tracking-wider ${
                                    autoPlayNext ? "text-[#c29b68]" : "text-[#6e665b]"
                                }`}
                            >
                                {autoPlayNext ? "ON" : "OFF"}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
