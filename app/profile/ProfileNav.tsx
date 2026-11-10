"use client";

import {
    Bell,
    Bookmark,
    Clock3,
    Link2,
    PlayCircle,
    Settings,
    Shield,
    UserRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export interface ProfileNavItem {
    id: string;
    label: string;
    href: string;
    icon: typeof UserRound;
    badge?: string;
    onClick?: (e: React.MouseEvent) => void;
}

export default function ProfileNav() {
    const pathname = usePathname();

    const navItems: ProfileNavItem[] = [
        {
            id: "profile",
            label: "Profile",
            href: "/profile",
            icon: UserRound,
        },
        {
            id: "account",
            label: "Account",
            href: "/profile/account",
            icon: Shield,
        },
        {
            id: "continue",
            label: "Continue",
            href: "/profile/continue-watching",
            icon: PlayCircle,
        },
        {
            id: "watchlist",
            label: "Watch List",
            href: "/profile/my-list",
            icon: Bookmark,
        },
        {
            id: "recently-watched",
            label: "Recently Watched",
            href: "/profile/recently-watched",
            icon: Clock3,
        },
        {
            id: "notifications",
            label: "Notifications",
            href: "#notifications",
            icon: Bell,
            badge: "Soon",
            onClick: (e) => e.preventDefault(),
        },
        {
            id: "anilist",
            label: "AniList",
            href: "/profile/anilist",
            icon: Link2,
        },
        {
            id: "settings",
            label: "Settings",
            href: "/profile/settings",
            icon: Settings,
        },
    ];

    return (
        <nav
            className="flex items-center gap-1.5 overflow-x-auto p-1.5 rounded-xl border border-cyan-400/20 bg-[#060913]/90 backdrop-blur-xl shadow-[0_12px_36px_rgba(0,0,0,0.6),0_0_20px_rgba(6,182,212,0.08)] [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            aria-label="Profile navigation"
        >
            {navItems.map((item) => {
                const Icon = item.icon;
                const normalizedPath = pathname ? pathname.replace(/\/+$/, "") : "";
                const isActive =
                    item.id === "profile"
                        ? normalizedPath === "/profile"
                        : normalizedPath === item.href;

                return (
                    <Link
                        key={item.id}
                        href={item.href}
                        onClick={item.onClick}
                        className={`flex shrink-0 items-center gap-2 px-3.5 py-2 rounded-lg font-mono text-xs font-semibold transition ${
                            isActive
                                ? "bg-white text-black shadow-[0_0_20px_rgba(6,182,212,0.4)]"
                                : "text-white/60 hover:text-cyan-300 hover:bg-white/[0.04]"
                        }`}
                        aria-current={isActive ? "page" : undefined}
                    >
                        <Icon size={14} aria-hidden="true" />
                        <span>{item.label}</span>
                        {item.badge && (
                            <span
                                className={`text-[9px] uppercase px-1.5 py-0.5 rounded tracking-wider ${
                                    isActive
                                        ? "bg-black/20 text-black"
                                        : "border border-cyan-400/30 bg-cyan-950/40 text-cyan-300"
                                }`}
                            >
                                {item.badge}
                            </span>
                        )}
                    </Link>
                );
            })}
        </nav>
    );
}
