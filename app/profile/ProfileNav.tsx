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
            className="flex items-center gap-1.5 overflow-x-auto p-1.5 rounded-xl border border-[#2e2720] bg-[#171411] [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
                                ? "bg-[#c29b68] text-[#0f0d0b]"
                                : "text-[#a89f91] hover:text-[#f5f0e8] hover:bg-[#1e1a16]"
                        }`}
                        aria-current={isActive ? "page" : undefined}
                    >
                        <Icon size={14} aria-hidden="true" />
                        <span>{item.label}</span>
                        {item.badge && (
                            <span
                                className={`text-[9px] uppercase px-1.5 py-0.5 rounded tracking-wider ${
                                    isActive
                                        ? "bg-[#0f0d0b]/20 text-[#0f0d0b]"
                                        : "border border-[#2e2720] bg-[#1e1a16] text-[#c29b68]"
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
