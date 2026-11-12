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
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 animate-fade-in"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget && !busy) onClose();
            }}
        >
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={`${baseId}-title`}
                className="w-full max-w-md rounded-xl border border-[#2e2720] bg-[#171411] p-6 space-y-5 text-[#f5f0e8]"
            >
                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-[#2e2720]">
                    <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-lg bg-[#1e1a16] border border-[#2e2720] flex items-center justify-center text-[#c29b68]">
                            <Mail size={16} />
                        </div>
                        <h3 id={`${baseId}-title`} className="font-mono text-sm font-bold uppercase tracking-wider text-[#f5f0e8]">
                            Change Email Address
                        </h3>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={busy}
                        className="text-[#6e665b] hover:text-[#f5f0e8] transition disabled:opacity-30 cursor-pointer p-1"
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
                        <label className="block font-mono text-[11px] text-[#6e665b] mb-1 uppercase tracking-wider">
                            Current Email
                        </label>
                        <div className="px-3.5 py-2 rounded-lg border border-[#2e2720] bg-[#0f0d0b] text-[#6e665b] font-mono text-xs truncate">
                            {currentEmail}
                        </div>
                    </div>

                    {/* New Email Input */}
                    <div>
                        <label htmlFor={`${baseId}-new-email`} className="block font-mono text-[11px] text-[#6e665b] mb-1 uppercase tracking-wider">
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
                                className="w-full h-10 px-3.5 pl-9 rounded-lg border border-[#2e2720] bg-[#0f0d0b] text-[#f5f0e8] font-mono text-xs focus:outline-none focus:border-[#c29b68] focus:ring-1 focus:ring-[#c29b68]/40 transition"
                            />
                            <Mail size={14} className="absolute left-3 top-3 text-[#6e665b]" />
                        </div>
                    </div>

                    {/* Current Password Input */}
                    <div>
                        <label htmlFor={`${baseId}-current-password`} className="block font-mono text-[11px] text-[#6e665b] mb-1 uppercase tracking-wider">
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
                                className="w-full h-10 px-3.5 pl-9 pr-9 rounded-lg border border-[#2e2720] bg-[#0f0d0b] text-[#f5f0e8] font-mono text-xs focus:outline-none focus:border-[#c29b68] focus:ring-1 focus:ring-[#c29b68]/40 transition"
                            />
                            <Lock size={14} className="absolute left-3 top-3 text-[#6e665b]" />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-2.5 text-[#6e665b] hover:text-[#f5f0e8] transition cursor-pointer"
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
                            className="px-4 py-2 rounded-lg border border-[#2e2720] bg-[#1e1a16] text-[#a89f91] hover:text-[#f5f0e8] hover:bg-[#2e2720] font-mono text-xs font-semibold transition cursor-pointer disabled:opacity-40"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={busy || !newEmail.trim() || !currentPassword}
                            className="px-5 py-2 rounded-lg bg-[#c29b68] text-[#0f0d0b] font-mono text-xs font-semibold hover:bg-[#d4a373] transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-2"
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
