"use client";

import Link from "next/link";
import type { ReactNode, RefObject } from "react";

export interface NavItem {
    id: string;
    icon: ReactNode;
    label: string;
    href?: string;
    active?: boolean;
    disabled?: boolean;
    onClick?: () => void;
    ariaCurrent?: "page" | undefined;
    ariaHaspopup?: "menu" | undefined;
    ariaExpanded?: boolean;
    buttonRef?: RefObject<HTMLButtonElement | null>;
}

interface LimelightNavProps {
    items: NavItem[];
    className?: string;
}

export function LimelightNav({ items, className = "" }: LimelightNavProps) {
    const rawActiveIndex = items.findIndex((item) => item.active);
    const hasActive = rawActiveIndex !== -1;
    const activeIndex = hasActive ? rawActiveIndex : 0;

    return (
        <nav
            className={`anime-navbar ${className}`.trim()}
            aria-label="AnimeVerse navigation"
            style={{
                "--active-index": activeIndex,
                "--nav-item-count": items.length,
                "--limelight-opacity": hasActive ? 1 : 0,
            } as React.CSSProperties}
        >
            <div className="anime-navbar-group">
                <span
                    className="anime-navbar-limelight"
                    aria-hidden="true"
                    style={{ opacity: hasActive ? 1 : 0 }}
                />
                {items.map((item) => {
                    const content = (
                        <>
                            {item.icon}
                            <span className="sr-only">{item.label}</span>
                        </>
                    );
                    const itemClassName = `anime-nav-item${item.active ? " anime-nav-active" : ""}${item.disabled ? " anime-nav-disabled" : ""}`;
                    const commonProps = {
                        className: itemClassName,
                        "aria-label": item.label,
                        "aria-current": item.ariaCurrent,
                        "aria-haspopup": item.ariaHaspopup,
                        "aria-expanded": item.ariaExpanded,
                        title: item.label,
                    } as const;

                    if (item.href && !item.disabled) {
                        return (
                            <Link key={item.id} href={item.href} {...commonProps}>
                                {content}
                            </Link>
                        );
                    }

                    return (
                        <button
                            key={item.id}
                            type="button"
                            ref={item.buttonRef}
                            {...commonProps}
                            onClick={item.onClick}
                            disabled={item.disabled}
                        >
                            {content}
                        </button>
                    );
                })}
            </div>
        </nav>
    );
}
