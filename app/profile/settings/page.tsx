"use client";

import { BookmarkCheck, Check, Headphones, LogOut, Play, Settings } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { signOutUser } from "../../auth/authActions";
import ConfirmModal from "../../components/ConfirmModal";
import {
    getAniListResumePausedDropped,
    setAniListResumePausedDropped,
} from "../../lib/anilistAuth";

export default function SettingsPage() {
    const router = useRouter();

    const [audioPref, setAudioPref] = useState<"sub" | "dub">(() => {
        if (typeof window === "undefined") return "sub";
        try {
            const stored = localStorage.getItem("animeverse_pref_audio");
            return stored === "sub" || stored === "dub" ? stored : "sub";
        } catch {
            return "sub";
        }
    });

    const [autoplay, setAutoplay] = useState<boolean>(() => {
        if (typeof window === "undefined") return true;
        try {
            const stored = localStorage.getItem("animeverse_pref_autoplay");
            return stored !== null ? stored === "true" : true;
        } catch {
            return true;
        }
    });

    const [autoSkipIntro, setAutoSkipIntro] = useState<boolean>(() => {
        if (typeof window === "undefined") return false;
        try {
            const stored = localStorage.getItem("animeverse_pref_skip_intro");
            return stored !== null ? stored === "true" : false;
        } catch {
            return false;
        }
    });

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
        try {
            localStorage.setItem("animeverse_pref_audio", val);
            flashSavedNotice();
        } catch {
            /* ignore */
        }
    };

    const handleAutoplayToggle = () => {
        const next = !autoplay;
        setAutoplay(next);
        try {
            localStorage.setItem("animeverse_pref_autoplay", String(next));
            flashSavedNotice();
        } catch {
            /* ignore */
        }
    };

    const handleAutoSkipToggle = () => {
        const next = !autoSkipIntro;
        setAutoSkipIntro(next);
        try {
            localStorage.setItem("animeverse_pref_skip_intro", String(next));
            flashSavedNotice();
        } catch {
            /* ignore */
        }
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
            <div className="rounded-xl border border-white/10 bg-[#060913]/90 backdrop-blur-xl p-5 shadow-lg">
                <div className="flex items-center gap-2 mb-3 pb-3 border-b border-white/10">
                    <Headphones size={17} className="text-cyan-400" />
                    <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                        Default Audio Track
                    </h2>
                </div>

                <p className="font-mono text-xs text-white/50 mb-4">
                    Choose your default audio experience when opening episodes.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                    <button
                        type="button"
                        onClick={() => handleAudioChange("sub")}
                        className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition ${
                            audioPref === "sub"
                                ? "border-cyan-400/60 bg-cyan-400/10 text-white shadow-[0_0_16px_rgba(6,182,212,0.25)]"
                                : "border-white/10 bg-[#030712]/60 text-white/60 hover:border-cyan-400/30 hover:text-white"
                        }`}
                    >
                        <div
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                audioPref === "sub"
                                    ? "border-cyan-400 bg-cyan-400 text-black shadow-[0_0_8px_rgba(6,182,212,0.6)]"
                                    : "border-white/40"
                            }`}
                        >
                            {audioPref === "sub" && (
                                <div className="h-1.5 w-1.5 rounded-full bg-black" />
                            )}
                        </div>
                        <div>
                            <span className="block font-mono text-xs font-bold">
                                English Subtitles (SUB)
                            </span>
                            <span className="font-mono text-[11px] text-white/40 mt-0.5 block">
                                Original Japanese voice acting with English subtitles.
                            </span>
                        </div>
                    </button>

                    <button
                        type="button"
                        onClick={() => handleAudioChange("dub")}
                        className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition ${
                            audioPref === "dub"
                                ? "border-cyan-400/60 bg-cyan-400/10 text-white shadow-[0_0_16px_rgba(6,182,212,0.25)]"
                                : "border-white/10 bg-[#030712]/60 text-white/60 hover:border-cyan-400/30 hover:text-white"
                        }`}
                    >
                        <div
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                audioPref === "dub"
                                    ? "border-cyan-400 bg-cyan-400 text-black shadow-[0_0_8px_rgba(6,182,212,0.6)]"
                                    : "border-white/40"
                            }`}
                        >
                            {audioPref === "dub" && (
                                <div className="h-1.5 w-1.5 rounded-full bg-black" />
                            )}
                        </div>
                        <div>
                            <span className="block font-mono text-xs font-bold">
                                English Dubbed (DUB)
                            </span>
                            <span className="font-mono text-[11px] text-white/40 mt-0.5 block">
                                English voice acting when available for the series.
                            </span>
                        </div>
                    </button>
                </div>
            </div>

            {/* Video Player Toggles */}
            <div className="rounded-xl border border-white/10 bg-[#060913]/90 backdrop-blur-xl p-5 shadow-lg">
                <div className="flex items-center gap-2 mb-3 pb-3 border-b border-white/10">
                    <Play size={17} className="text-cyan-400" />
                    <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                        Playback Automation
                    </h2>
                </div>

                <div className="space-y-4 max-w-xl">
                    {/* Autoplay Next Episode */}
                    <div className="flex items-center justify-between gap-4 p-3 rounded-lg border border-white/10 bg-[#030712]/60">
                        <div>
                            <strong className="block font-mono text-xs text-white">
                                Autoplay Next Episode
                            </strong>
                            <span className="font-mono text-[11px] text-white/40">
                                Automatically advance to the next episode when current episode finishes.
                            </span>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={autoplay}
                            onClick={handleAutoplayToggle}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                autoplay ? "bg-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.5)]" : "bg-neutral-800"
                            }`}
                        >
                            <span
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-black shadow ring-0 transition duration-200 ease-in-out ${
                                    autoplay ? "translate-x-5" : "translate-x-0"
                                }`}
                            />
                        </button>
                    </div>

                    {/* Auto Skip Intro */}
                    <div className="flex items-center justify-between gap-4 p-3 rounded-lg border border-white/10 bg-[#030712]/60">
                        <div>
                            <strong className="block font-mono text-xs text-white">
                                Auto Skip Theme Songs
                            </strong>
                            <span className="font-mono text-[11px] text-white/40">
                                Automatically skip opening and ending themes when chapter timings are available.
                            </span>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={autoSkipIntro}
                            onClick={handleAutoSkipToggle}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                autoSkipIntro ? "bg-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.5)]" : "bg-neutral-800"
                            }`}
                        >
                            <span
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-black shadow ring-0 transition duration-200 ease-in-out ${
                                    autoSkipIntro ? "translate-x-5" : "translate-x-0"
                                }`}
                            />
                        </button>
                    </div>
                </div>
            </div>

            {/* AniList Automation */}
            <div className="rounded-xl border border-white/10 bg-[#060913]/90 backdrop-blur-xl p-5 shadow-lg">
                <div className="flex items-center gap-2 mb-3 pb-3 border-b border-white/10">
                    <BookmarkCheck size={17} className="text-cyan-400" />
                    <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                        AniList Automation
                    </h2>
                </div>

                <div className="space-y-4 max-w-xl">
                    <div className="flex items-center justify-between gap-4 p-3 rounded-lg border border-white/10 bg-[#030712]/60">
                        <div>
                            <strong className="block font-mono text-xs text-white">
                                Resume Paused & Dropped Anime
                            </strong>
                            <span className="font-mono text-[11px] text-white/40">
                                Automatically transition Paused or Dropped titles back to Watching when you resume playback. When disabled, your paused and dropped statuses are strictly preserved.
                            </span>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={resumePausedDropped}
                            onClick={handleResumePausedDroppedToggle}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                resumePausedDropped ? "bg-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.5)]" : "bg-neutral-800"
                            }`}
                        >
                            <span
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-black shadow ring-0 transition duration-200 ease-in-out ${
                                    resumePausedDropped ? "translate-x-5" : "translate-x-0"
                                }`}
                            />
                        </button>
                    </div>
                </div>
            </div>

            {/* Session / Sign out */}
            <div className="rounded-xl border border-white/10 bg-[#060913]/90 backdrop-blur-xl p-5 shadow-lg">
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
