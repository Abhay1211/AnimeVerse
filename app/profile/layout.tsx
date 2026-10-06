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
                <main className="min-h-screen bg-[#050505] text-[#f5f5f5] flex items-center justify-center p-6">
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
                <main className="min-h-screen bg-[#050505] text-[#f5f5f5] flex items-center justify-center p-6 pb-28">
                    <div className="max-w-md w-full border border-white/10 rounded-2xl bg-white/[0.03] p-8 text-center backdrop-blur-xl shadow-2xl">
                        <div className="mx-auto w-14 h-14 rounded-2xl bg-white/[0.06] border border-white/15 flex items-center justify-center mb-5 text-white">
                            <UserRound size={28} />
                        </div>
                        <h1 className="font-mono text-xl font-bold tracking-tight mb-2">
                            SIGN IN TO ANIMEVERSE
                        </h1>
                        <p className="font-mono text-xs text-white/50 leading-relaxed mb-6">
                            Sign in to access your profile, customize your banner and avatar, connect your AniList account, and track your anime library.
                        </p>
                        <Link
                            href="/auth"
                            className="inline-flex items-center justify-center w-full py-3 px-4 rounded-xl bg-white text-black font-mono text-xs font-bold tracking-wider hover:bg-neutral-200 transition"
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
            <main className="min-h-screen bg-[#050505] text-[#f5f5f5] pb-[calc(7rem+env(safe-area-inset-bottom,0px))]">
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
