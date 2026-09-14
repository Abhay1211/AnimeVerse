"use client";

import { Bookmark, LogOut, PlayCircle, Settings, UserRound } from "lucide-react";
import type { User } from "firebase/auth";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { signOutUser } from "../auth/authActions";
import { initialsFor } from "../lib/initials";

interface AccountMenuProps {
    user: User;
    /** The top-right account trigger button this popover is anchored to. */
    anchorRef: React.RefObject<HTMLButtonElement | null>;
    onClose: () => void;
}

/**
 * Account dropdown for a signed-in user: identity, destination links, LOG OUT.
 *
 * Rendered as a sibling of <nav class="anime-navbar"> (never a descendant) so
 * it is not clipped by the navbar's `overflow: hidden`; positioned with
 * `position: fixed` from the anchor button's rect, opening downward below the
 * top-right trigger. Reads the Firebase Auth user directly — no Firestore
 * request.
 */
export default function AccountMenu({
    user,
    anchorRef,
    onClose,
}: AccountMenuProps) {
    const menuRef = useRef<HTMLDivElement>(null);

    const [pos, setPos] = useState<{ top: number; right: number } | null>(
        null
    );
    const [loggingOut, setLoggingOut] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const displayName = user.displayName?.trim() || "AnimeVerse User";
    const email = user.email?.trim() || "No email on file";
    const initials = initialsFor(displayName);

    // Pin the popover below the anchored trigger button, opening downward.
    // The trigger is `position: fixed`, so the anchor only moves on resize.
    useEffect(() => {
        const anchor = anchorRef.current;
        if (!anchor) return;

        const place = () => {
            const rect = anchor.getBoundingClientRect();
            setPos({
                top: rect.bottom + 10,
                right: Math.max(12, window.innerWidth - rect.right),
            });
        };

        const raf = requestAnimationFrame(place);
        window.addEventListener("resize", place);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener("resize", place);
        };
    }, [anchorRef]);

    const style: React.CSSProperties = pos
        ? { top: pos.top, right: pos.right }
        : { visibility: "hidden" };

    // Close on outside pointer / Escape.
    useEffect(() => {
        const onPointerDown = (event: PointerEvent) => {
            const target = event.target as Node;
            if (menuRef.current?.contains(target)) return;
            if (anchorRef.current?.contains(target)) return; // toggle handles itself
            onClose();
        };

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                onClose();
                anchorRef.current?.focus();
            }
        };

        document.addEventListener("pointerdown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("pointerdown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [anchorRef, onClose]);

    // Move focus into the menu when it opens.
    useEffect(() => {
        menuRef.current?.focus();
    }, []);

    const handleLogout = async () => {
        if (loggingOut) return;

        setLoggingOut(true);
        setError(null);

        const result = await signOutUser();

        if (result.status === "ok") {
            // useAuthUser()'s listener flips the shared user to null, the parent
            // unmounts this menu, and Profile reverts to its /auth link.
            onClose();
            return;
        }

        setLoggingOut(false);
        setError(result.message);
    };

    return (
        <div
            ref={menuRef}
            className="account-menu"
            role="menu"
            aria-label="Account"
            tabIndex={-1}
            style={style}
        >
            <div className="account-menu-header">
                <span className="account-menu-avatar" aria-hidden="true">
                    {user.photoURL ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={user.photoURL} alt="" />
                    ) : (
                        initials
                    )}
                </span>

                <div className="account-menu-identity">
                    <span className="account-menu-name">{displayName}</span>
                    <span className="account-menu-email">{email}</span>
                </div>
            </div>

            <div className="account-menu-divider" role="separator" />

            <Link
                href="/profile"
                role="menuitem"
                className="account-menu-item"
                onClick={onClose}
            >
                <UserRound size={15} aria-hidden="true" />
                Profile
            </Link>

            <Link
                href="/library?filter=watching"
                role="menuitem"
                className="account-menu-item"
                onClick={onClose}
            >
                <PlayCircle size={15} aria-hidden="true" />
                Continue Watching
            </Link>

            <Link
                href="/library"
                role="menuitem"
                className="account-menu-item"
                onClick={onClose}
            >
                <Bookmark size={15} aria-hidden="true" />
                Watch List
            </Link>

            <div className="account-menu-divider" role="separator" />

            <Link
                href="/profile#settings"
                role="menuitem"
                className="account-menu-item"
                onClick={onClose}
            >
                <Settings size={15} aria-hidden="true" />
                Settings
            </Link>

            <div className="account-menu-divider" role="separator" />

            {error && (
                <p className="account-menu-error" role="alert">
                    {error}
                </p>
            )}

            <button
                type="button"
                role="menuitem"
                className="account-menu-logout font-mono"
                onClick={handleLogout}
                disabled={loggingOut}
            >
                <LogOut size={13} aria-hidden="true" />
                {loggingOut ? "LOGGING OUT…" : "LOG OUT"}
            </button>
        </div>
    );
}
