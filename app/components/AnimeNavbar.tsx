"use client";

import {
    House,
    PanelsTopLeft,
    PlayCircle,
    Search,
    UserRound,
} from "lucide-react";
import { usePathname } from "next/navigation";

import { LimelightNav, type NavItem } from "./ui/limelight-nav";

export default function AnimeNavbar() {
    const pathname = usePathname();

    const isHomeActive =
        pathname === "/anime" || pathname.startsWith("/anime/");
    const isBrowseActive =
        pathname === "/browse" ||
        pathname.startsWith("/browse/") ||
        pathname.startsWith("/genre/");
    const isSearchActive =
        pathname === "/search" || pathname.startsWith("/search/");
    const isContinueActive = pathname === "/profile/continue-watching";
    const isProfileActive =
        (pathname === "/profile" ||
            pathname === "/auth" ||
            pathname.startsWith("/profile/")) &&
        !isContinueActive;

    const navItems: NavItem[] = [
        {
            id: "home",
            icon: <House size={18} aria-hidden="true" />,
            label: "Home",
            href: "/anime",
            active: isHomeActive,
            ariaCurrent: isHomeActive ? "page" : undefined,
        },
        {
            id: "browse",
            icon: <PanelsTopLeft size={18} aria-hidden="true" />,
            label: "Browse",
            href: "/browse",
            active: isBrowseActive,
            ariaCurrent: isBrowseActive ? "page" : undefined,
        },
        {
            id: "search",
            icon: <Search size={18} aria-hidden="true" />,
            label: "Search",
            href: "/search",
            active: isSearchActive,
            ariaCurrent: isSearchActive ? "page" : undefined,
        },
        {
            id: "continue",
            icon: <PlayCircle size={18} aria-hidden="true" />,
            label: "Continue",
            href: "/profile/continue-watching",
            active: isContinueActive,
            ariaCurrent: isContinueActive ? "page" : undefined,
        },
        {
            id: "profile",
            icon: <UserRound size={18} aria-hidden="true" />,
            label: "Profile",
            href: "/profile",
            active: isProfileActive,
            ariaCurrent: isProfileActive ? "page" : undefined,
        },
    ];

    return <LimelightNav items={navItems} />;
}
