"use client";

import { BookmarkCheck, Check, FastForward, Headphones, LogOut, Settings, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { signOutUser } from "../../auth/authActions";
import ConfirmModal from "../../components/ConfirmModal";
import {
    getAniListResumePausedDropped,
    setAniListResumePausedDropped,
} from "../../lib/anilistAuth";
import {
    getAudioPreference,
    getHighestQualityPreference,
    setAudioPreference,
    setHighestQualityPreference,
    useAutoSkip,
    useAutoPlayNext,
    useIsHydrated,
} from "../../lib/playbackPreferences";

export default function SettingsPage() {
    const router = useRouter();

    const [audioPref, setAudioPref] = useState<"sub" | "dub">(() => {
        return getAudioPreference();
    });

    const [highestQuality, setHighestQuality] = useState<boolean>(() => {
        return getHighestQualityPreference();
    });

    const [autoSkip, setAutoSkip] = useAutoSkip();
    const [autoPlayNext, setAutoPlayNext] = useAutoPlayNext();
    const prefsLoaded = useIsHydrated();

    const [resumePausedDropped, setResumePausedDropped] = useState<boolean>(() => {
        return getAniListResumePausedDropped();
    });

    const [savedNotice, setSavedNotice] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);
    const [confirmSignOut, setConfirmSignOut] = useState(false);

    const flashSavedNotice = () => {
        setSavedNotice(true);
        const timer = setTimeout(() => setSavedNotice(false), 2000);
        return () => clearTimeout(timer);
    };

    const handleAudioChange = (val: "sub" | "dub") => {
        setAudioPref(val);
        setAudioPreference(val);
        flashSavedNotice();
    };

    const handleHighestQualityToggle = () => {
        const next = !highestQuality;
        setHighestQuality(next);
        setHighestQualityPreference(next);
        flashSavedNotice();
    };

    const handleAutoSkipToggle = () => {
        setAutoSkip(!autoSkip);
        flashSavedNotice();
    };

    const handleAutoPlayNextToggle = () => {
        setAutoPlayNext(!autoPlayNext);
        flashSavedNotice();
    };

    const handleResumePausedDroppedToggle = () => {
        const next = !resumePausedDropped;
        setResumePausedDropped(next);
        setAniListResumePausedDropped(next);
        flashSavedNotice();
    };

    const handleSignOut = async () => {
        if (loggingOut) return;
        setLoggingOut(true);
        const res = await signOutUser();
        if (res.status === "ok") {
            router.replace("/auth");
            return;
        }
        setLoggingOut(false);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
                <div>
                    <div className="flex items-center gap-2">
                        <Settings className="text-white/70" size={22} />
                        <h1 className="font-mono text-xl font-bold tracking-tight text-white">
                            STREAMING PREFERENCES
                        </h1>
                    </div>
                    <p className="font-mono text-xs text-white/40 mt-1">
                        Customize your playback settings, default audio, and account behavior.
                    </p>
                </div>

                {savedNotice && (
                    <span className="font-mono text-xs text-emerald-400 border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 rounded-md inline-flex items-center gap-1.5 self-start sm:self-auto animate-fade-in">
                        <Check size={14} /> Preferences Saved
                    </span>
                )}
            </div>

            {/* Audio Preferences */}
            <div className="rounded-xl border border-[#2e2720] bg-[#171411] p-5">
                <div className="flex items-center gap-2 mb-3 pb-3 border-b border-[#2e2720]">
                    <Headphones size={17} className="text-[#c29b68]" />
                    <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#f5f0e8]">
                        Default Audio Track
                    </h2>
                </div>

                <p className="font-mono text-xs text-[#a89f91] mb-4">
                    Choose your default audio experience when opening episodes.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                    <button
                        type="button"
                        onClick={() => handleAudioChange("sub")}
                        className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition ${
                            audioPref === "sub"
                                ? "border-[#c29b68] bg-[#1e1a16] text-[#f5f0e8]"
                                : "border-[#2e2720] bg-[#0f0d0b] text-[#a89f91] hover:border-[#6e665b] hover:text-[#f5f0e8]"
                        }`}
                    >
                        <div
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                audioPref === "sub"
                                    ? "border-[#c29b68] bg-[#c29b68]"
                                    : "border-[#2e2720]"
                            }`}
                        >
                            {audioPref === "sub" && (
                                <div className="h-1.5 w-1.5 rounded-full bg-[#0f0d0b]" />
                            )}
                        </div>
                        <div>
                            <span className="block font-mono text-xs font-bold">
                                English Subtitles (SUB)
                            </span>
                            <span className="font-mono text-[11px] text-[#6e665b] mt-0.5 block">
                                Original Japanese voice acting with English subtitles.
                            </span>
                        </div>
                    </button>

                    <button
                        type="button"
                        onClick={() => handleAudioChange("dub")}
                        className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition ${
                            audioPref === "dub"
                                ? "border-[#c29b68] bg-[#1e1a16] text-[#f5f0e8]"
                                : "border-[#2e2720] bg-[#0f0d0b] text-[#a89f91] hover:border-[#6e665b] hover:text-[#f5f0e8]"
                        }`}
                    >
                        <div
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                audioPref === "dub"
                                    ? "border-[#c29b68] bg-[#c29b68]"
                                    : "border-[#2e2720]"
                            }`}
                        >
                            {audioPref === "dub" && (
                                <div className="h-1.5 w-1.5 rounded-full bg-[#0f0d0b]" />
                            )}
                        </div>
                        <div>
                            <span className="block font-mono text-xs font-bold">
                                English Dubbed (DUB)
                            </span>
                            <span className="font-mono text-[11px] text-[#6e665b] mt-0.5 block">
                                English voice acting when available for the series.
                            </span>
                        </div>
                    </button>
                </div>
            </div>

            {/* Video Quality Preferences */}
            <div className="rounded-xl border border-[#2e2720] bg-[#171411] p-5">
                <div className="flex items-center gap-2 mb-3 pb-3 border-b border-[#2e2720]">
                    <Sparkles size={17} className="text-[#c29b68]" />
                    <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#f5f0e8]">
                        Playback Quality
                    </h2>
                </div>

                <div className="space-y-4 max-w-xl">
                    <div className="flex items-center justify-between gap-4 p-3 rounded-lg border border-[#2e2720] bg-[#1e1a16]">
                        <div>
                            <strong className="block font-mono text-xs text-[#f5f0e8]">
                                Auto Highest Quality
                            </strong>
                            <span className="font-mono text-[11px] text-[#a89f91]">
                                Automatically select the highest available resolution (1080p, 720p) supported by the streaming provider. When disabled, standard adaptive streaming is used.
                            </span>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={highestQuality}
                            onClick={handleHighestQualityToggle}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                highestQuality ? "bg-[#c29b68]" : "bg-[#2e2720]"
                            }`}
                        >
                            <span
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[#0f0d0b] shadow ring-0 transition duration-200 ease-in-out ${
                                    highestQuality ? "translate-x-5" : "translate-x-0"
                                }`}
                            />
                        </button>
                    </div>
                </div>
            </div>

            {/* Playback Automation Preferences */}
            <div className="rounded-xl border border-[#2e2720] bg-[#171411] p-5">
                <div className="flex items-center gap-2 mb-3 pb-3 border-b border-[#2e2720]">
                    <FastForward size={17} className="text-[#c29b68]" />
                    <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#f5f0e8]">
                        Playback Automation &amp; Auto Skip
                    </h2>
                </div>

                <div className="space-y-4 max-w-xl">
                    <div className="flex items-center justify-between gap-4 p-3 rounded-lg border border-[#2e2720] bg-[#1e1a16]">
                        <div>
                            <strong className="block font-mono text-xs text-[#f5f0e8]">
                                Auto Play Next Episode
                            </strong>
                            <span className="font-mono text-[11px] text-[#a89f91]">
                                Automatically advance to and play the next episode when the current episode finishes.
                            </span>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={autoPlayNext}
                            onClick={handleAutoPlayNextToggle}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent focus:outline-none ${
                                prefsLoaded ? "transition-colors duration-200 ease-in-out" : ""
                            } ${
                                autoPlayNext ? "bg-[#c29b68]" : "bg-[#2e2720]"
                            }`}
                        >
                            <span
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[#0f0d0b] shadow ring-0 ${
                                    prefsLoaded ? "transition duration-200 ease-in-out" : ""
                                } ${
                                    autoPlayNext ? "translate-x-5" : "translate-x-0"
                                }`}
                            />
                        </button>
                    </div>

                    <div className="flex items-center justify-between gap-4 p-3 rounded-lg border border-[#2e2720] bg-[#1e1a16]">
                        <div>
                            <strong className="block font-mono text-xs text-[#f5f0e8]">
                                Auto Skip Intro &amp; Outro
                            </strong>
                            <span className="font-mono text-[11px] text-[#a89f91]">
                                Automatically skip anime opening and ending sequences when supported by the streaming player.
                            </span>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={autoSkip}
                            onClick={handleAutoSkipToggle}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent focus:outline-none ${
                                prefsLoaded ? "transition-colors duration-200 ease-in-out" : ""
                            } ${
                                autoSkip ? "bg-[#c29b68]" : "bg-[#2e2720]"
                            }`}
                        >
                            <span
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[#0f0d0b] shadow ring-0 ${
                                    prefsLoaded ? "transition duration-200 ease-in-out" : ""
                                } ${
                                    autoSkip ? "translate-x-5" : "translate-x-0"
                                }`}
                            />
                        </button>
                    </div>
                </div>
            </div>

            {/* AniList Automation */}
            <div className="rounded-xl border border-[#2e2720] bg-[#171411] p-5">
                <div className="flex items-center gap-2 mb-3 pb-3 border-b border-[#2e2720]">
                    <BookmarkCheck size={17} className="text-[#c29b68]" />
                    <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#f5f0e8]">
                        AniList Automation
                    </h2>
                </div>

                <div className="space-y-4 max-w-xl">
                    <div className="flex items-center justify-between gap-4 p-3 rounded-lg border border-[#2e2720] bg-[#1e1a16]">
                        <div>
                            <strong className="block font-mono text-xs text-[#f5f0e8]">
                                Resume Paused & Dropped Anime
                            </strong>
                            <span className="font-mono text-[11px] text-[#a89f91]">
                                Automatically transition Paused or Dropped titles back to Watching when you resume playback. When disabled, your paused and dropped statuses are strictly preserved.
                            </span>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={resumePausedDropped}
                            onClick={handleResumePausedDroppedToggle}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                resumePausedDropped ? "bg-[#c29b68]" : "bg-[#2e2720]"
                            }`}
                        >
                            <span
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[#0f0d0b] shadow ring-0 transition duration-200 ease-in-out ${
                                    resumePausedDropped ? "translate-x-5" : "translate-x-0"
                                }`}
                            />
                        </button>
                    </div>
                </div>
            </div>

            {/* Session / Sign out */}
            <div className="rounded-xl border border-[#2e2720] bg-[#171411] p-5">
                <div className="flex items-center gap-2 mb-3 pb-3 border-b border-white/10">
                    <LogOut size={17} className="text-white/60" />
                    <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                        Account Session
                    </h2>
                </div>

                <p className="font-mono text-xs text-white/50 mb-4">
                    Sign out of your active AnimeVerse session on this device.
                </p>

                <button
                    type="button"
                    onClick={() => setConfirmSignOut(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 font-mono text-xs font-bold hover:bg-red-500/20 hover:border-red-500/50 transition cursor-pointer"
                >
                    <LogOut size={14} /> SIGN OUT
                </button>
            </div>

            {/* Confirm Sign Out Modal */}
            <ConfirmModal
                open={confirmSignOut}
                tone="danger"
                title="Sign Out of AnimeVerse?"
                description="Are you sure you want to sign out of your account on this device?"
                confirmLabel="Sign Out"
                busyLabel="Signing Out…"
                onConfirm={handleSignOut}
                onClose={() => setConfirmSignOut(false)}
            />
        </div>
    );
}
