"use client";

import Link from "next/link";
import { UserRound } from "lucide-react";
import type { ReactNode } from "react";

import AnimeNavbar from "../components/AnimeNavbar";
import { AnimeVerseLoader } from "../components/ui/AnimeVerseLoader";
import { useAuthUser } from "../lib/useAuthUser";
import ProfileNav from "./ProfileNav";

export default function ProfileLayout({ children }: { children: ReactNode }) {
    const { user, loading: authLoading } = useAuthUser();

    if (authLoading) {
        return (
            <>
                <AnimeVerseLoader
                    title="OPENING YOUR COLLECTION"
                    subtitle="Verifying your account session..."
                    badge="ANIMEVERSE · PROFILE"
                    variant="screen"
                />
                <AnimeNavbar />
            </>
        );
    }

    if (!user) {
        return (
            <>
                <AnimeNavbar />
                <main className="min-h-screen bg-[#0f0d0b] text-[#f5f0e8] flex items-center justify-center p-6 pb-28">
                    <div className="max-w-md w-full border border-[#2e2720] rounded-xl bg-[#171411] p-8 text-center">
                        <div className="mx-auto w-14 h-14 rounded-xl bg-[#1e1a16] border border-[#2e2720] flex items-center justify-center mb-5 text-[#c29b68]">
                            <UserRound size={28} />
                        </div>
                        <h1 className="font-mono text-xl font-bold tracking-tight mb-2 text-[#f5f0e8]">
                            SIGN IN TO ANIMEVERSE
                        </h1>
                        <p className="font-mono text-xs text-[#a89f91] leading-relaxed mb-6">
                            Sign in to access your profile, customize your banner and avatar, connect your AniList account, and track your anime library.
                        </p>
                        <Link
                            href="/auth"
                            className="inline-flex items-center justify-center w-full py-3 px-4 rounded-xl bg-[#c29b68] text-[#0f0d0b] font-mono text-xs font-semibold tracking-wider hover:bg-[#d4a373] transition"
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
            <main className="min-h-screen bg-[#0f0d0b] text-[#f5f0e8] pb-[calc(7rem+env(safe-area-inset-bottom,0px))]">
                <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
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
