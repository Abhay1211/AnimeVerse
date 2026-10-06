"use client";

import {
    ArrowLeft,
    ArrowRight,
    Bookmark,
    Calendar,
    Eye,
    Grid2X2,
    Home,
    RotateCw,
    User,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";

import { useAuthUser } from "../lib/useAuthUser";
import AccountMenu from "./AccountMenu";
import { LimelightNav, type NavItem } from "./ui/limelight-nav";

// Profile/account access lives in the persistent top-right trigger now (see
// the `account-trigger-wrap` below), not in this row — it used to be an
// "auth"-flagged item here that resolved to /profile or /auth depending on
// sign-in state; that same resolution now happens once, for the trigger.
export default function AnimeNavbar() {
    const pathname = usePathname();
    const { user } = useAuthUser();

    const [menuOpen, setMenuOpen] = useState(false);
    const profileBtnRef = useRef<HTMLButtonElement>(null);

    // Render-phase reset (the pattern AnimeSearch uses): close the account menu
    // whenever the route changes or the user signs out — no effect needed.
    const menuKey = `${pathname}|${user ? user.uid : "none"}`;
    const [trackedMenuKey, setTrackedMenuKey] = useState(menuKey);
    if (menuKey !== trackedMenuKey) {
        setTrackedMenuKey(menuKey);
        if (menuOpen) setMenuOpen(false);
    }

    const isHomeActive = pathname === "/anime" || pathname.startsWith("/anime/");
    const isBrowseActive = pathname === "/browse" || pathname.startsWith("/genre/");
    const isScheduleActive = pathname === "/schedule" || pathname.startsWith("/schedule/");
    const isProfileActive = pathname === "/profile";
    const isBookmarksActive = pathname === "/profile/my-list" || pathname === "/library";
    const isRecentActive = pathname === "/recently-viewed";
    const accountHref = user ? "/profile" : "/auth";
    const goBack = () => window.history.back();
    const goForward = () => window.history.forward();
    const refresh = () => window.location.reload();
    const navItems: NavItem[] = [
        {
            id: "back",
            icon: <ArrowLeft size={19} aria-hidden="true" />,
            label: "Go back",
            onClick: goBack,
        },
        {
            id: "forward",
            icon: <ArrowRight size={19} aria-hidden="true" />,
            label: "Go forward",
            onClick: goForward,
        },
        {
            id: "refresh",
            icon: <RotateCw size={18} aria-hidden="true" />,
            label: "Refresh",
            onClick: refresh,
        },
        {
            id: "home",
            icon: <Home size={19} aria-hidden="true" />,
            label: "Home",
            href: "/anime",
            active: isHomeActive,
            ariaCurrent: isHomeActive ? "page" : undefined,
        },
        {
            id: "browse",
            icon: <Grid2X2 size={19} aria-hidden="true" />,
            label: "Browse",
            href: "/browse",
            active: isBrowseActive,
            ariaCurrent: isBrowseActive ? "page" : undefined,
        },
        {
            id: "schedule",
            icon: <Calendar size={19} aria-hidden="true" />,
            label: "Schedule",
            href: "/schedule",
            active: isScheduleActive,
            ariaCurrent: isScheduleActive ? "page" : undefined,
        },
        {
            id: "profile",
            icon: <User size={19} aria-hidden="true" />,
            label: "Profile",
            href: user ? undefined : accountHref,
            active: isProfileActive,
            ariaCurrent: isProfileActive ? "page" : undefined,
            onClick: user ? () => setMenuOpen((open) => !open) : undefined,
            ariaHaspopup: user ? "menu" : undefined,
            ariaExpanded: user ? menuOpen : undefined,
            buttonRef: user ? profileBtnRef : undefined,
        },
        {
            id: "bookmark",
            icon: <Bookmark size={19} aria-hidden="true" />,
            label: "Bookmarks",
            href: "/profile/my-list",
            active: isBookmarksActive,
            ariaCurrent: isBookmarksActive ? "page" : undefined,
        },
        {
            id: "recent",
            icon: <Eye size={19} aria-hidden="true" />,
            label: "Recently viewed",
            href: "/recently-viewed",
            active: isRecentActive,
            ariaCurrent: isRecentActive ? "page" : undefined,
        },
    ];

    return (
        <>
            <LimelightNav items={navItems} />

        {/* Persistent account control — top-right, independent of the
            bottom pill nav. Signed in: opens the account dropdown (below).
            Signed out: links straight to /auth, taking over the path the
            bottom nav's old Profile item used to provide. Nothing renders
            while auth state is still resolving, so there's no signed-in/out
            flash. */}
        {menuOpen && user && (
            <AccountMenu
                user={user}
                anchorRef={profileBtnRef}
                onClose={() => setMenuOpen(false)}
            />
        )}
        </>
    );
}
