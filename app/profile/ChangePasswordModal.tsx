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
                            <KeyRound size={16} />
                        </div>
                        <h3 id={`${baseId}-title`} className="font-mono text-sm font-bold uppercase tracking-wider text-[#f5f0e8]">
                            Change Password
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
                        <span>Re-enter your current password to authorize changing your password.</span>
                    </div>

                    {/* Current Password Input */}
                    <div>
                        <label htmlFor={`${baseId}-current`} className="block font-mono text-[11px] text-[#6e665b] mb-1 uppercase tracking-wider">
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
                                className="w-full h-10 px-3.5 pl-9 pr-9 rounded-lg border border-[#2e2720] bg-[#0f0d0b] text-[#f5f0e8] font-mono text-xs focus:outline-none focus:border-[#c29b68] focus:ring-1 focus:ring-[#c29b68]/40 transition"
                            />
                            <Lock size={14} className="absolute left-3 top-3 text-[#6e665b]" />
                            <button
                                type="button"
                                onClick={() => setShowCurrent(!showCurrent)}
                                className="absolute right-3 top-2.5 text-[#6e665b] hover:text-[#f5f0e8] transition cursor-pointer"
                                aria-label={showCurrent ? "Hide password" : "Show password"}
                            >
                                {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                        </div>
                    </div>

                    {/* New Password Input */}
                    <div>
                        <label htmlFor={`${baseId}-new`} className="block font-mono text-[11px] text-[#6e665b] mb-1 uppercase tracking-wider">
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
                                className="w-full h-10 px-3.5 pl-9 pr-9 rounded-lg border border-[#2e2720] bg-[#0f0d0b] text-[#f5f0e8] font-mono text-xs focus:outline-none focus:border-[#c29b68] focus:ring-1 focus:ring-[#c29b68]/40 transition"
                            />
                            <KeyRound size={14} className="absolute left-3 top-3 text-[#6e665b]" />
                            <button
                                type="button"
                                onClick={() => setShowNew(!showNew)}
                                className="absolute right-3 top-2.5 text-[#6e665b] hover:text-[#f5f0e8] transition cursor-pointer"
                                aria-label={showNew ? "Hide password" : "Show password"}
                            >
                                {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                        </div>
                    </div>

                    {/* Confirm New Password Input */}
                    <div>
                        <label htmlFor={`${baseId}-confirm`} className="block font-mono text-[11px] text-[#6e665b] mb-1 uppercase tracking-wider">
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
                                className="w-full h-10 px-3.5 pl-9 rounded-lg border border-[#2e2720] bg-[#0f0d0b] text-[#f5f0e8] font-mono text-xs focus:outline-none focus:border-[#c29b68] focus:ring-1 focus:ring-[#c29b68]/40 transition"
                            />
                            <Lock size={14} className="absolute left-3 top-3 text-[#6e665b]" />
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
                            disabled={busy || !currentPassword || newPassword.length < 6 || !confirmPassword}
                            className="px-5 py-2 rounded-lg bg-[#c29b68] text-[#0f0d0b] font-mono text-xs font-semibold hover:bg-[#d4a373] transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-2"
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
