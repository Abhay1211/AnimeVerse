"use client";

import { AlertCircle, Check, Eye, EyeOff, Lock, Mail, ShieldAlert, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { changeEmail } from "../auth/authActions";

interface ChangeEmailModalProps {
    open: boolean;
    currentEmail: string;
    onClose: () => void;
    onSuccess: (newEmail: string, message?: string) => void;
}

export default function ChangeEmailModal({
    open,
    currentEmail,
    onClose,
    onSuccess,
}: ChangeEmailModalProps) {
    const [newEmail, setNewEmail] = useState("");
    const [currentPassword, setCurrentPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [prevOpen, setPrevOpen] = useState(open);

    if (open !== prevOpen) {
        setPrevOpen(open);
        if (open) {
            setNewEmail("");
            setCurrentPassword("");
            setShowPassword(false);
            setBusy(false);
            setError(null);
        }
    }

    const dialogRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const baseId = useId();

    useEffect(() => {
        if (!open) return;
        const raf = requestAnimationFrame(() => inputRef.current?.focus());
        return () => cancelAnimationFrame(raf);
    }, [open]);

    // Escape key listener & body scroll lock
    useEffect(() => {
        if (!open) return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !busy) {
                e.preventDefault();
                onClose();
            }
        };

        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [open, busy, onClose]);

    if (!open) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (busy) return;

        const trimmed = newEmail.trim();
        if (!trimmed) {
            setError("Please enter a new email address.");
            return;
        }
        if (trimmed.toLowerCase() === currentEmail.toLowerCase()) {
            setError("New email must be different from your current email.");
            return;
        }
        if (!currentPassword) {
            setError("Please enter your current password to confirm.");
            return;
        }

        setBusy(true);
        setError(null);

        const res = await changeEmail(currentPassword, trimmed);
        setBusy(false);

        if (res.status === "ok") {
            onSuccess(trimmed, res.message);
            onClose();
        } else {
            setError(res.message);
        }
    };

    return createPortal(
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget && !busy) onClose();
            }}
        >
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={`${baseId}-title`}
                className="w-full max-w-md rounded-2xl border border-cyan-400/25 bg-[#060913]/95 backdrop-blur-xl p-6 shadow-[0_0_50px_rgba(0,0,0,0.8)] space-y-5 text-white"
            >
                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                    <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-lg bg-cyan-400/10 border border-cyan-400/20 flex items-center justify-center text-cyan-400">
                            <Mail size={16} />
                        </div>
                        <h3 id={`${baseId}-title`} className="font-mono text-sm font-bold uppercase tracking-wider text-white">
                            Change Email Address
                        </h3>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={busy}
                        className="text-white/40 hover:text-cyan-400 transition disabled:opacity-30 cursor-pointer p-1"
                        aria-label="Close"
                    >
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Security Notice */}
                    <div className="flex items-start gap-2.5 p-3 rounded-lg border border-amber-500/20 bg-amber-500/10 text-amber-300 font-mono text-xs">
                        <ShieldAlert size={16} className="shrink-0 mt-0.5" />
                        <span>For your security, enter your current password to verify your identity.</span>
                    </div>

                    {/* Current Email Display */}
                    <div>
                        <label className="block font-mono text-[11px] text-white/50 mb-1 uppercase tracking-wider">
                            Current Email
                        </label>
                        <div className="px-3.5 py-2 rounded-lg border border-white/10 bg-[#030712]/60 text-white/40 font-mono text-xs truncate">
                            {currentEmail}
                        </div>
                    </div>

                    {/* New Email Input */}
                    <div>
                        <label htmlFor={`${baseId}-new-email`} className="block font-mono text-[11px] text-white/50 mb-1 uppercase tracking-wider">
                            New Email Address
                        </label>
                        <div className="relative">
                            <input
                                ref={inputRef}
                                id={`${baseId}-new-email`}
                                type="email"
                                required
                                value={newEmail}
                                onChange={(e) => {
                                    setNewEmail(e.target.value);
                                    setError(null);
                                }}
                                placeholder="name@example.com"
                                className="w-full h-10 px-3.5 pl-9 rounded-lg border border-white/15 bg-[#030712] text-white font-mono text-xs focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400/40 transition"
                            />
                            <Mail size={14} className="absolute left-3 top-3 text-white/40" />
                        </div>
                    </div>

                    {/* Current Password Input */}
                    <div>
                        <label htmlFor={`${baseId}-current-password`} className="block font-mono text-[11px] text-white/50 mb-1 uppercase tracking-wider">
                            Current Password
                        </label>
                        <div className="relative">
                            <input
                                id={`${baseId}-current-password`}
                                type={showPassword ? "text" : "password"}
                                required
                                value={currentPassword}
                                onChange={(e) => {
                                    setCurrentPassword(e.target.value);
                                    setError(null);
                                }}
                                placeholder="••••••••••••"
                                className="w-full h-10 px-3.5 pl-9 pr-9 rounded-lg border border-white/15 bg-[#030712] text-white font-mono text-xs focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400/40 transition"
                            />
                            <Lock size={14} className="absolute left-3 top-3 text-white/40" />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-2.5 text-white/40 hover:text-cyan-400 transition cursor-pointer"
                                aria-label={showPassword ? "Hide password" : "Show password"}
                            >
                                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                        </div>
                    </div>

                    {/* Error Banner */}
                    {error && (
                        <div className="flex items-center gap-2 p-3 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 font-mono text-xs">
                            <AlertCircle size={15} className="shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Modal Actions */}
                    <div className="flex items-center justify-end gap-3 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={busy}
                            className="px-4 py-2 rounded-lg border border-white/15 bg-white/5 text-white/70 hover:text-white hover:bg-white/10 font-mono text-xs font-semibold transition cursor-pointer disabled:opacity-40"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={busy || !newEmail.trim() || !currentPassword}
                            className="px-5 py-2 rounded-lg bg-white text-black font-mono text-xs font-bold hover:bg-neutral-200 hover:shadow-[0_0_16px_rgba(6,182,212,0.35)] transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-2"
                        >
                            {busy ? (
                                "Updating…"
                            ) : (
                                <>
                                    <Check size={14} />
                                    <span>Update Email</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
}
