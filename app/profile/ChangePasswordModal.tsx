"use client";

import { AlertCircle, Check, Eye, EyeOff, KeyRound, Lock, ShieldAlert, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { changePassword } from "../auth/authActions";

interface ChangePasswordModalProps {
    open: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

export default function ChangePasswordModal({
    open,
    onClose,
    onSuccess,
}: ChangePasswordModalProps) {
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showCurrent, setShowCurrent] = useState(false);
    const [showNew, setShowNew] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [prevOpen, setPrevOpen] = useState(open);

    if (open !== prevOpen) {
        setPrevOpen(open);
        if (open) {
            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
            setShowCurrent(false);
            setShowNew(false);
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

        if (!currentPassword) {
            setError("Current password is required.");
            return;
        }
        if (newPassword.length < 6) {
            setError("New password must be at least 6 characters.");
            return;
        }
        if (newPassword !== confirmPassword) {
            setError("New password and confirmation do not match.");
            return;
        }
        if (newPassword === currentPassword) {
            setError("New password must be different from your current password.");
            return;
        }

        setBusy(true);
        setError(null);

        const res = await changePassword(currentPassword, newPassword);
        setBusy(false);

        if (res.status === "ok") {
            onSuccess();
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
                            <KeyRound size={16} />
                        </div>
                        <h3 id={`${baseId}-title`} className="font-mono text-sm font-bold uppercase tracking-wider text-white">
                            Change Password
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
                        <span>Re-enter your current password to authorize changing your password.</span>
                    </div>

                    {/* Current Password Input */}
                    <div>
                        <label htmlFor={`${baseId}-current`} className="block font-mono text-[11px] text-white/50 mb-1 uppercase tracking-wider">
                            Current Password
                        </label>
                        <div className="relative">
                            <input
                                ref={inputRef}
                                id={`${baseId}-current`}
                                type={showCurrent ? "text" : "password"}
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
                                onClick={() => setShowCurrent(!showCurrent)}
                                className="absolute right-3 top-2.5 text-white/40 hover:text-cyan-400 transition cursor-pointer"
                                aria-label={showCurrent ? "Hide password" : "Show password"}
                            >
                                {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                        </div>
                    </div>

                    {/* New Password Input */}
                    <div>
                        <label htmlFor={`${baseId}-new`} className="block font-mono text-[11px] text-white/50 mb-1 uppercase tracking-wider">
                            New Password
                        </label>
                        <div className="relative">
                            <input
                                id={`${baseId}-new`}
                                type={showNew ? "text" : "password"}
                                required
                                minLength={6}
                                value={newPassword}
                                onChange={(e) => {
                                    setNewPassword(e.target.value);
                                    setError(null);
                                }}
                                placeholder="At least 6 characters"
                                className="w-full h-10 px-3.5 pl-9 pr-9 rounded-lg border border-white/15 bg-[#030712] text-white font-mono text-xs focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400/40 transition"
                            />
                            <KeyRound size={14} className="absolute left-3 top-3 text-white/40" />
                            <button
                                type="button"
                                onClick={() => setShowNew(!showNew)}
                                className="absolute right-3 top-2.5 text-white/40 hover:text-cyan-400 transition cursor-pointer"
                                aria-label={showNew ? "Hide password" : "Show password"}
                            >
                                {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                        </div>
                    </div>

                    {/* Confirm New Password Input */}
                    <div>
                        <label htmlFor={`${baseId}-confirm`} className="block font-mono text-[11px] text-white/50 mb-1 uppercase tracking-wider">
                            Confirm New Password
                        </label>
                        <div className="relative">
                            <input
                                id={`${baseId}-confirm`}
                                type={showNew ? "text" : "password"}
                                required
                                minLength={6}
                                value={confirmPassword}
                                onChange={(e) => {
                                    setConfirmPassword(e.target.value);
                                    setError(null);
                                }}
                                placeholder="Re-enter new password"
                                className="w-full h-10 px-3.5 pl-9 rounded-lg border border-white/15 bg-[#030712] text-white font-mono text-xs focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400/40 transition"
                            />
                            <Lock size={14} className="absolute left-3 top-3 text-white/40" />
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
                            disabled={busy || !currentPassword || newPassword.length < 6 || !confirmPassword}
                            className="px-5 py-2 rounded-lg bg-white text-black font-mono text-xs font-bold hover:bg-neutral-200 hover:shadow-[0_0_16px_rgba(6,182,212,0.35)] transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-2"
                        >
                            {busy ? (
                                "Updating…"
                            ) : (
                                <>
                                    <Check size={14} />
                                    <span>Update Password</span>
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
