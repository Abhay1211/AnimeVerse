"use client";

import {
    ArrowLeft,
    ArrowRight,
    Bell,
    Bookmark,
    Eye,
    Grid2X2,
    Home,
    Search,
    UserRound,
} from "lucide-react";
import { initialsFor } from "../lib/initials";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";

import { useAuthUser } from "../lib/useAuthUser";
import AccountMenu from "./AccountMenu";

// Profile/account access lives in the persistent top-right trigger now (see
// the `account-trigger-wrap` below), not in this row — it used to be an
// "auth"-flagged item here that resolved to /profile or /auth depending on
// sign-in state; that same resolution now happens once, for the trigger.
const navItems = [
    {
        label: "Home",
        icon: Home,
        href: "/anime",
    },
    {
        label: "Browse",
        icon: Grid2X2,
        href: "/browse",
    },
    {
        label: "Search",
        icon: Search,
        href: "/search",
    },
    {
        label: "Alerts",
        icon: Bell,
        href: "#",
        disabled: true,
    },
    {
        label: "List",
        icon: Bookmark,
        href: "/library",
    },
    {
        label: "Recent",
        icon: Eye,
        href: "/recently-viewed",
    },
];

export default function AnimeNavbar() {
    const pathname = usePathname();
    const { user, loading: authLoading } = useAuthUser();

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

    const goBack = () => window.history.back();
    const goForward = () => window.history.forward();

    const displayName = user?.displayName?.trim() || "AnimeVerse User";
    const initials = initialsFor(displayName);

    return (
        <>
        <nav
            className="anime-navbar"
            aria-label="AnimeVerse navigation"
        >
            <div className="anime-navbar-group anime-navbar-history">
                <button
                    type="button"
                    className="anime-nav-item"
                    onClick={goBack}
                    aria-label="Go back"
                >
                    <ArrowLeft size={17} />
                </button>

                <button
                    type="button"
                    className="anime-nav-item"
                    onClick={goForward}
                    aria-label="Go forward"
                >
                    <ArrowRight size={17} />
                </button>
            </div>

            <span className="anime-navbar-divider" />

            <div className="anime-navbar-group">
                {navItems.map((item) => {
                    const Icon = item.icon;

                    if (item.disabled) {
                        return (
                            <button
                                key={item.label}
                                type="button"
                                className="anime-nav-item anime-nav-disabled"
                                disabled
                                aria-label={`${item.label} coming soon`}
                            >
                                <Icon size={17} />
                            </button>
                        );
                    }

                    const isActive =
                        pathname === item.href ||
                        (
                            item.href === "/anime" &&
                            pathname.startsWith("/anime/")
                        );

                    return (
                        <Link
                            key={item.label}
                            href={item.href}
                            className={`anime-nav-item ${
                                isActive
                                    ? "anime-nav-active"
                                    : ""
                            }`}
                            aria-label={item.label}
                        >
                            <Icon size={17} />
                        </Link>
                    );
                })}
            </div>
        </nav>

        {/* Persistent account control — top-right, independent of the
            bottom pill nav. Signed in: opens the account dropdown (below).
            Signed out: links straight to /auth, taking over the path the
            bottom nav's old Profile item used to provide. Nothing renders
            while auth state is still resolving, so there's no signed-in/out
            flash. */}
        {!authLoading && (
            <div className="account-trigger-wrap">
                {user ? (
                    <button
                        ref={profileBtnRef}
                        type="button"
                        className="account-trigger"
                        onClick={() => setMenuOpen((open) => !open)}
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        aria-label="Account menu"
                    >
                        {user.photoURL ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={user.photoURL} alt="" />
                        ) : (
                            <span aria-hidden="true">{initials}</span>
                        )}
                    </button>
                ) : (
                    <Link
                        href="/auth"
                        className="account-trigger"
                        aria-label="Sign in"
                    >
                        <UserRound size={17} />
                    </Link>
                )}
            </div>
        )}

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
