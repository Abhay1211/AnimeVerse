"use client";

import Link from "next/link";
import { UserRound } from "lucide-react";
import type { ReactNode } from "react";

import AnimeNavbar from "../components/AnimeNavbar";
import { useAuthUser } from "../lib/useAuthUser";
import ProfileNav from "./ProfileNav";

export default function ProfileLayout({ children }: { children: ReactNode }) {
    const { user, loading: authLoading } = useAuthUser();

    if (authLoading) {
        return (
            <>
                <AnimeNavbar />
                <main className="min-h-screen bg-[#030712] text-[#f5f5f5] flex items-center justify-center p-6">
                    <div className="anime-browse-loading font-mono text-xs text-white/50">
                        LOADING PROFILE…
                    </div>
                </main>
            </>
        );
    }

    if (!user) {
        return (
            <>
                <AnimeNavbar />
                <main className="min-h-screen bg-[#030712] text-[#f5f5f5] flex items-center justify-center p-6 pb-28">
                    <div className="max-w-md w-full border border-cyan-400/25 rounded-2xl bg-[#060913]/95 p-8 text-center backdrop-blur-xl shadow-[0_20px_60px_rgba(0,0,0,0.8),0_0_30px_rgba(6,182,212,0.12)]">
                        <div className="mx-auto w-14 h-14 rounded-2xl bg-cyan-950/30 border border-cyan-400/30 flex items-center justify-center mb-5 text-cyan-300 shadow-[0_0_16px_rgba(6,182,212,0.25)]">
                            <UserRound size={28} />
                        </div>
                        <h1 className="font-mono text-xl font-bold tracking-tight mb-2 text-white">
                            SIGN IN TO ANIMEVERSE
                        </h1>
                        <p className="font-mono text-xs text-white/50 leading-relaxed mb-6">
                            Sign in to access your profile, customize your banner and avatar, connect your AniList account, and track your anime library.
                        </p>
                        <Link
                            href="/auth"
                            className="inline-flex items-center justify-center w-full py-3 px-4 rounded-xl bg-white text-black font-mono text-xs font-bold tracking-wider shadow-[0_0_24px_rgba(6,182,212,0.35)] hover:bg-cyan-50 hover:shadow-[0_0_32px_rgba(6,182,212,0.55)] transition"
                        >
                            SIGN IN OR REGISTER
                        </Link>
                    </div>
                </main>
            </>
        );
    }

    return (
        <>
            <main className="min-h-screen bg-[#030712] text-[#f5f5f5] pb-[calc(7rem+env(safe-area-inset-bottom,0px))]">
                <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
                    {/* Top Horizontal Profile Navigation Bar */}
                    <ProfileNav />

                    {/* Section Page Content */}
                    <div className="min-w-0">
                        {children}
                    </div>
                </div>
            </main>
            <AnimeNavbar />
        </>
    );
}
