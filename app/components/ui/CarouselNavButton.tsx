"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";

export interface CarouselNavButtonProps
    extends ButtonHTMLAttributes<HTMLButtonElement> {
    direction: "left" | "right";
    size?: "sm" | "md" | "lg";
    label?: string;
}

export function CarouselNavButton({
    direction,
    size = "md",
    label,
    className = "",
    disabled = false,
    onClick,
    ...rest
}: CarouselNavButtonProps) {
    const isLeft = direction === "left";
    const Icon = isLeft ? ChevronLeft : ChevronRight;

    const sizeClasses = {
        sm: "h-8 w-8 min-w-[32px]",
        md: "h-9 w-9 sm:h-10 sm:w-10 min-w-[36px] sm:min-w-[40px]",
        lg: "h-11 w-11 sm:h-12 sm:w-12 min-w-[44px] sm:min-w-[48px]",
    }[size];

    const iconSizes = {
        sm: 15,
        md: 18,
        lg: 22,
    }[size];

    const defaultLabel = isLeft ? "Scroll left" : "Scroll right";

    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            aria-disabled={disabled}
            aria-label={label || defaultLabel}
            title={label || defaultLabel}
            className={`
                group relative inline-flex shrink-0 items-center justify-center
                rounded-full border border-[#2e2720] bg-[#171411] text-[#a89f91]
                transition-all duration-200 cursor-pointer select-none
                hover:border-[#c29b68] hover:bg-[#1e1a16] hover:text-[#f5f0e8]
                active:scale-95
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c29b68] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f0d0b]
                disabled:opacity-20 disabled:cursor-not-allowed disabled:pointer-events-none disabled:border-white/5 disabled:shadow-none
                ${sizeClasses}
                ${className}
            `.trim()}
            {...rest}
        >
            <Icon
                size={iconSizes}
                className="shrink-0 transition-transform duration-150 group-hover:scale-110 group-active:scale-95"
                aria-hidden="true"
            />
        </button>
    );
}

export default CarouselNavButton;

