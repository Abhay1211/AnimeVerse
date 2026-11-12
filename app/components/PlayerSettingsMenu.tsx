"use client";

import type { RefObject } from "react";
import { Check, Lock, X } from "lucide-react";
import type { VideoSubtitle } from "../lib/providers/types";

export type QualityLevel = { index: number; height: number; bitrate: number };

export function formatQuality(level: QualityLevel): string {
    return level.height
        ? `${level.height}p`
        : level.bitrate
        ? `${Math.round(level.bitrate / 1000)}k`
        : "Unknown";
}

const SUBTITLE_COLORS = [
    "#ffffff",
    "#facc15",
    "#86efac",
    "#93c5fd",
    "#f472b6",
] as const;

export type PlayerSettingsMenuProps = {
    panelRef: RefObject<HTMLDivElement | null>;
    onClose: () => void;
    onLock: () => void;
    subtitles: VideoSubtitle[];
    activeSubtitleIndex: number | "off";
    onSelectSubtitle: (selection: number | "off") => void;
    levels: QualityLevel[];
    sortedLevels: QualityLevel[];
    qualityAvailable: boolean;
    currentLevel: number;
    onChangeQuality: (levelIndex: number) => void;
    autoNext: boolean;
    onToggleAutoNext: () => void;
    subtitleColor: string;
    onChangeSubtitleColor: (color: string) => void;
    subtitleOpacity: number;
    onChangeSubtitleOpacity: (opacity: number) => void;
    subtitlePosition: number;
    onChangeSubtitlePosition: (position: number) => void;
    subtitleSize: number;
    onChangeSubtitleSize: (size: number) => void;
};

export default function PlayerSettingsMenu({
    panelRef,
    onClose,
    onLock,
    subtitles,
    activeSubtitleIndex,
    onSelectSubtitle,
    levels,
    sortedLevels,
    qualityAvailable,
    currentLevel,
    onChangeQuality,
    autoNext,
    onToggleAutoNext,
    subtitleColor,
    onChangeSubtitleColor,
    subtitleOpacity,
    onChangeSubtitleOpacity,
    subtitlePosition,
    onChangeSubtitlePosition,
    subtitleSize,
    onChangeSubtitleSize,
}: PlayerSettingsMenuProps) {
    return (
        <div
            ref={panelRef}
            className="absolute right-3 top-14 z-30 max-h-[calc(100%-4.5rem)] w-[min(78vw,240px)] overflow-y-auto overscroll-contain rounded-xl border border-[#2e2720] bg-[#171411] p-4 font-mono text-xs"
        >
            <div className="mb-3 flex items-center justify-between border-b border-[#2e2720] pb-3">
                <span className="text-xs font-bold tracking-[0.14em] text-[#f5f0e8]">
                    Settings
                </span>
                <button
                    type="button"
                    onClick={onClose}
                    className="text-[#6e665b] transition hover:text-[#f5f0e8]"
                    aria-label="Close settings"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>

            <p className="mb-2 text-[10px] font-bold tracking-[0.18em] text-[#c29b68]">
                SUBTITLES
            </p>

            <button
                type="button"
                onClick={onLock}
                className="mb-3 flex h-8 w-full items-center justify-between rounded-lg border border-[#2e2720] bg-[#1e1a16] px-2.5 text-left text-xs text-[#a89f91] transition hover:border-[#6e665b] hover:bg-[#2e2720] hover:text-[#f5f0e8]"
            >
                <span className="flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5 text-[#6e665b]" />
                    <span>Lock Screen</span>
                </span>
                <span className="text-[10px] text-[#6e665b]">LOCK</span>
            </button>

            {/* Playback controls that live in the control bar on >=sm
                screens but are hidden there on mobile — surfaced here so
                every player control stays reachable at 360–412px. */}
            <div className="mb-3 space-y-3 border-b border-[#2e2720] pb-3 sm:hidden">
                <div>
                    <p className="mb-1.5 text-[10px] font-bold tracking-[0.18em] text-[#c29b68]">
                        SUBTITLE TRACK
                    </p>
                    <div className="space-y-1">
                        <button
                            type="button"
                            onClick={() => onSelectSubtitle("off")}
                            className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-[11px] transition ${
                                activeSubtitleIndex === "off"
                                    ? "border border-[#2e2720] bg-[#1e1a16] text-[#c29b68]"
                                    : "text-[#a89f91] hover:bg-[#1e1a16] hover:text-[#f5f0e8]"
                            }`}
                        >
                            <span>Off</span>
                            {activeSubtitleIndex === "off" && (
                                <Check className="h-3.5 w-3.5 shrink-0 text-[#c29b68]" />
                            )}
                        </button>
                        {subtitles.map((subtitle, index) => (
                            <button
                                key={`settings-sub-${subtitle.url}-${index}`}
                                type="button"
                                onClick={() => onSelectSubtitle(index)}
                                className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-[11px] transition ${
                                    activeSubtitleIndex === index
                                        ? "border border-[#2e2720] bg-[#1e1a16] text-[#c29b68]"
                                        : "text-[#a89f91] hover:bg-[#1e1a16] hover:text-[#f5f0e8]"
                                }`}
                            >
                                <span className="truncate">
                                    {subtitle.language || `Track ${index + 1}`}
                                </span>
                                {activeSubtitleIndex === index && (
                                    <Check className="h-3.5 w-3.5 shrink-0 text-[#c29b68]" />
                                )}
                            </button>
                        ))}
                        {subtitles.length === 0 && (
                            <p className="px-2.5 py-1.5 text-[11px] text-[#6e665b]">
                                No subtitles for this source
                            </p>
                        )}
                    </div>
                </div>

                {levels.length > 0 && (
                    <div>
                        <p className="mb-1.5 text-[10px] font-bold tracking-[0.18em] text-[#c29b68]">
                            QUALITY
                        </p>
                        {qualityAvailable ? (
                            <div className="space-y-1">
                                <button
                                    type="button"
                                    onClick={() => onChangeQuality(-1)}
                                    className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-[11px] transition ${
                                        currentLevel < 0
                                            ? "border border-[#2e2720] bg-[#1e1a16] text-[#c29b68]"
                                            : "text-[#a89f91] hover:bg-[#1e1a16] hover:text-[#f5f0e8]"
                                    }`}
                                >
                                    <span>Auto</span>
                                    {currentLevel < 0 && (
                                        <Check className="h-3.5 w-3.5 shrink-0 text-[#c29b68]" />
                                    )}
                                </button>
                                {sortedLevels.map((level) => (
                                    <button
                                        key={`settings-q-${level.index}`}
                                        type="button"
                                        onClick={() =>
                                            onChangeQuality(level.index)
                                        }
                                        className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-[11px] transition ${
                                            currentLevel === level.index
                                                ? "border border-[#2e2720] bg-[#1e1a16] text-[#c29b68]"
                                                : "text-[#a89f91] hover:bg-[#1e1a16] hover:text-[#f5f0e8]"
                                        }`}
                                    >
                                        <span>{formatQuality(level)}</span>
                                        {currentLevel === level.index && (
                                            <Check className="h-3.5 w-3.5 shrink-0 text-[#c29b68]" />
                                        )}
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <p className="px-2.5 py-1.5 text-[11px] text-[#6e665b]">
                                {levels.length === 1
                                    ? `Only ${formatQuality(levels[0])} available`
                                    : "Quality unavailable"}
                            </p>
                        )}
                    </div>
                )}

                <button
                    type="button"
                    onClick={onToggleAutoNext}
                    aria-pressed={autoNext}
                    className={`flex h-8 w-full items-center justify-between rounded-lg border px-2.5 text-left text-[11px] transition ${
                        autoNext
                            ? "border-[#c29b68] bg-[#1e1a16] text-[#c29b68]"
                            : "border-[#2e2720] bg-[#1e1a16] text-[#a89f91] hover:bg-[#2e2720] hover:text-[#f5f0e8]"
                    }`}
                >
                    <span>Autoplay next episode</span>
                    <span
                        className={`text-[10px] font-bold ${
                            autoNext ? "text-[#c29b68]" : "text-[#6e665b]"
                        }`}
                    >
                        {autoNext ? "ON" : "OFF"}
                    </span>
                </button>
            </div>

            <div className="space-y-3 text-[11px] text-[#a89f91]">
                <div>
                    <div className="mb-2 flex items-center justify-between">
                        <span>Color</span>
                        <span
                            className="text-xs font-bold"
                            style={{ color: subtitleColor }}
                        >
                            Aa
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        {SUBTITLE_COLORS.map((color) => (
                            <button
                                key={color}
                                type="button"
                                onClick={() => onChangeSubtitleColor(color)}
                                className={`h-6 w-6 rounded-full border-2 transition ${
                                    subtitleColor === color
                                        ? "border-[#c29b68] ring-2 ring-[#c29b68]/40"
                                        : "border-transparent"
                                }`}
                                style={{ backgroundColor: color }}
                                aria-label={`Select subtitle color ${color}`}
                            />
                        ))}
                    </div>
                </div>

                <label className="block">
                    <span className="mb-2 flex justify-between">
                        <span>BG Opacity</span>
                        <span className="text-[#c29b68] font-semibold">{subtitleOpacity}%</span>
                    </span>
                    <input
                        className="h-1 w-full accent-[#c29b68]"
                        type="range"
                        min="0"
                        max="100"
                        value={subtitleOpacity}
                        onChange={(event) =>
                            onChangeSubtitleOpacity(Number(event.target.value))
                        }
                    />
                </label>

                <label className="block">
                    <span className="mb-2 flex justify-between">
                        <span>Position</span>
                        <span className="text-[#c29b68] font-semibold">{subtitlePosition}%</span>
                    </span>
                    <input
                        className="h-1 w-full accent-[#c29b68]"
                        type="range"
                        min="0"
                        max="100"
                        value={subtitlePosition}
                        onChange={(event) =>
                            onChangeSubtitlePosition(Number(event.target.value))
                        }
                    />
                </label>

                <label className="block">
                    <span className="mb-2 flex justify-between">
                        <span>Size</span>
                        <span className="text-[#c29b68] font-semibold">{subtitleSize}%</span>
                    </span>
                    <input
                        className="h-1 w-full accent-[#c29b68]"
                        type="range"
                        min="50"
                        max="150"
                        value={subtitleSize}
                        onChange={(event) =>
                            onChangeSubtitleSize(Number(event.target.value))
                        }
                    />
                </label>
            </div>
        </div>
    );
}
