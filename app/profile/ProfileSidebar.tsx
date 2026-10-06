"use client";

import {
    Bookmark,
    Clock3,
    Crown,
    Heart,
    LayoutDashboard,
    LogOut,
    PlayCircle,
    Settings,
    UserRound,
} from "lucide-react";
import type { User } from "firebase/auth";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useMemo, useState } from "react";

import { signOutUser } from "../auth/authActions";
import { initialsFor } from "../lib/initials";

export interface ProfileSidebarProps {
    user: User;
}

export const PROFILE_NAV_ITEMS = [
    { href: "/profile", label: "OVERVIEW", icon: LayoutDashboard },
    {
        href: "/profile/continue-watching",
        label: "CONTINUE WATCHING",
        icon: PlayCircle,
    },
    { href: "/profile/watch-history", label: "WATCH HISTORY", icon: Clock3 },
    { href: "/profile/my-list", label: "MY LIST", icon: Bookmark },
    { href: "/profile/favorites", label: "FAVORITES", icon: Heart },
    { href: "/profile/account", label: "ACCOUNT", icon: UserRound },
    { href: "/profile/settings", label: "SETTINGS", icon: Settings },
] as const;

const ACCOUNT_GROUP_START = PROFILE_NAV_ITEMS.findIndex(
    (item) => item.href === "/profile/account"
);

export default function ProfileSidebar({ user }: ProfileSidebarProps) {
    const pathname = usePathname();
    const router = useRouter();
    const [loggingOut, setLoggingOut] = useState(false);

    const displayName = user.displayName?.trim() || "AnimeVerse User";
    const email = user.email?.trim() || "No email on file";
    const initials = useMemo(() => initialsFor(displayName), [displayName]);

    const signInMethod = useMemo(
        () =>
            user.providerData
                .map((provider) =>
                    provider.providerId === "password"
                        ? "Email / Password"
                        : provider.providerId
                )
                .join(", ") || "Unknown",
        [user]
    );

    const handleLogout = async () => {
        if (loggingOut) return;
        setLoggingOut(true);
        const result = await signOutUser();
        if (result.status === "ok") {
            router.replace("/auth");
            return;
        }
        setLoggingOut(false);
    };

    return (
        <aside className="profile-sidebar" aria-label="Profile navigation">
            <div className="profile-sidebar-identity">
                <div className="profile-avatar-wrap">
                    {user.photoURL ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                            src={user.photoURL}
                            alt=""
                            className="profile-avatar"
                        />
                    ) : (
                        <div
                            className="profile-avatar profile-avatar-fallback"
                            aria-hidden="true"
                        >
                            {initials}
                        </div>
                    )}
                </div>
                <div className="profile-sidebar-user">
                    <strong>{displayName}</strong>
                    <span>{email}</span>
                    <small>{signInMethod}</small>
                </div>
            </div>

            <nav className="profile-sidebar-nav" aria-label="Profile sections">
                {PROFILE_NAV_ITEMS.map((item, index) => {
                    const Icon = item.icon;
                    const isActive =
                        item.href === "/profile"
                            ? pathname === "/profile"
                            : pathname === item.href ||
                              pathname.startsWith(item.href + "/");

                    return (
                        <Fragment key={item.href}>
                            {index === ACCOUNT_GROUP_START && (
                                <span className="profile-sidebar-divider" />
                            )}
                            <Link
                                href={item.href}
                                className={isActive ? "is-active" : ""}
                                aria-current={isActive ? "page" : undefined}
                            >
                                <Icon size={16} /> {item.label}
                            </Link>
                        </Fragment>
                    );
                })}

                <button
                    type="button"
                    onClick={handleLogout}
                    disabled={loggingOut}
                >
                    <LogOut size={16} />{" "}
                    {loggingOut ? "SIGNING OUT…" : "SIGN OUT"}
                </button>
            </nav>

            <span className="profile-sidebar-divider profile-sidebar-divider-foot" />
            <div className="profile-premium-card">
                <Crown size={20} />
                <strong>ANIMEVERSE PREMIUM</strong>
                <p>Unlock exclusive features and support AnimeVerse.</p>
                <button
                    type="button"
                    disabled
                    title="AnimeVerse Premium is coming soon"
                >
                    COMING SOON
                </button>
            </div>
        </aside>
    );
}
