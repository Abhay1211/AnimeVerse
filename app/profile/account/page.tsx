"use client";

import {
    AlertCircle,
    CheckCircle2,
    KeyRound,
    Lock,
    Mail,
    Shield,
    User as UserIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { updateDisplayName } from "../../auth/authActions";
import { fetchUserProfileData, type UserProfileData } from "../../lib/profileStorage";
import { useAuthUser } from "../../lib/useAuthUser";
import ChangeEmailModal from "../ChangeEmailModal";
import ChangePasswordModal from "../ChangePasswordModal";

const MAX_NAME_LENGTH = 40;

export default function AccountPage() {
    const { user } = useAuthUser();
    const [profileDoc, setProfileDoc] = useState<UserProfileData | null>(null);

    useEffect(() => {
        if (!user) return;
        fetchUserProfileData(user.uid).then((data) => {
            if (data) setProfileDoc(data);
        });
    }, [user]);

    // Editing Display Name
    const storedName = user?.displayName ?? "";
    const [nameDraft, setNameDraft] = useState(storedName);
    const [nameSynced, setNameSynced] = useState(storedName);
    if (nameSynced !== storedName) {
        setNameSynced(storedName);
        setNameDraft(storedName);
    }
    const [savingName, setSavingName] = useState(false);
    const [nameMsg, setNameMsg] = useState<{ ok: boolean; text: string } | null>(null);

    // Modals
    const [changeEmailOpen, setChangeEmailOpen] = useState(false);
    const [changePasswordOpen, setChangePasswordOpen] = useState(false);
    const [accountMsg, setAccountMsg] = useState<{ ok: boolean; text: string } | null>(null);

    const email = user?.email?.trim() || profileDoc?.email?.trim() || "No email on file";

    const signInProvider = useMemo(() => {
        if (!user) return "Email";
        const providers = user.providerData.map((p) =>
            p.providerId === "password" ? "Email / Password" : p.providerId
        );
        return providers.join(", ") || "Email";
    }, [user]);

    const isPasswordProvider = useMemo(() => {
        if (!user) return false;
        return user.providerData.some((p) => p.providerId === "password");
    }, [user]);

    const memberSince = useMemo(() => {
        const created = user?.metadata.creationTime;
        if (!created) return null;
        const d = new Date(created);
        return Number.isNaN(d.getTime())
            ? null
            : d.toLocaleDateString(undefined, {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
              });
    }, [user]);

    // Handle Edit Display Name
    const trimmedName = nameDraft.trim();
    const nameError =
        trimmedName.length === 0
            ? "Display name cannot be empty."
            : trimmedName.length > MAX_NAME_LENGTH
              ? `Keep under ${MAX_NAME_LENGTH} characters.`
              : null;
    const nameDirty = trimmedName !== storedName.trim();

    const handleSaveDisplayName = async (e: React.FormEvent) => {
        e.preventDefault();
        if (savingName || nameError || !nameDirty) return;
        setSavingName(true);
        setNameMsg(null);

        const res = await updateDisplayName(trimmedName);
        setSavingName(false);
        if (res.status === "ok") {
            setNameMsg({ ok: true, text: "Display name updated." });
            setTimeout(() => setNameMsg(null), 3000);
        } else {
            setNameMsg({ ok: false, text: res.message });
        }
    };

    return (
        <div className="space-y-6">
            <div className="rounded-2xl border border-white/10 bg-[#060913]/90 backdrop-blur-xl p-6 sm:p-7 shadow-2xl space-y-6">
                <div>
                    <h1 className="font-mono text-base font-bold text-white uppercase tracking-wider">
                        Account Information
                    </h1>
                    <p className="font-mono text-xs text-white/45 mt-0.5">
                        Manage your public identity, contact details, and account credentials.
                    </p>
                </div>

                {/* Account credential update feedback */}
                {accountMsg && (
                    <div
                        className={`flex items-center gap-2 p-3 rounded-lg border font-mono text-xs ${
                            accountMsg.ok
                                ? "border-cyan-400/30 bg-cyan-400/10 text-cyan-300"
                                : "border-red-500/30 bg-red-500/10 text-red-400"
                        }`}
                    >
                        {accountMsg.ok ? (
                            <CheckCircle2 size={15} />
                        ) : (
                            <AlertCircle size={15} />
                        )}
                        <span>{accountMsg.text}</span>
                    </div>
                )}

                {/* Display Name Section */}
                <form onSubmit={handleSaveDisplayName} noValidate className="space-y-3">
                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label
                                htmlFor="profile-displayname"
                                className="block font-mono text-[11px] text-white/50 uppercase tracking-wider"
                            >
                                Display Name
                            </label>
                            <span className="font-mono text-[10px] text-white/40">
                                {nameDraft.length} / {MAX_NAME_LENGTH}
                            </span>
                        </div>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                            <div className="relative flex-1">
                                <input
                                    id="profile-displayname"
                                    type="text"
                                    className="w-full h-10 px-3.5 pl-9 rounded-lg border border-white/15 bg-[#030712] text-white font-mono text-xs focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400/40 transition"
                                    value={nameDraft}
                                    maxLength={MAX_NAME_LENGTH}
                                    autoComplete="nickname"
                                    spellCheck={false}
                                    onChange={(e) => {
                                        setNameDraft(e.target.value);
                                        setNameMsg(null);
                                    }}
                                />
                                <UserIcon
                                    size={14}
                                    className="absolute left-3 top-3 text-white/40"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={savingName || !nameDirty || Boolean(nameError)}
                                className="h-10 px-4 rounded-lg bg-white text-black font-mono text-xs font-bold hover:bg-neutral-200 hover:shadow-[0_0_16px_rgba(6,182,212,0.35)] transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
                            >
                                {savingName ? "Saving…" : "Save Name"}
                            </button>
                        </div>
                        {nameError && nameDirty && (
                            <p className="font-mono text-[11px] text-red-400 mt-1.5">
                                {nameError}
                            </p>
                        )}
                    </div>

                    {nameMsg && (
                        <div
                            className={`flex items-center gap-2 p-3 rounded-lg border font-mono text-xs ${
                                nameMsg.ok
                                    ? "border-cyan-400/30 bg-cyan-400/10 text-cyan-300"
                                    : "border-red-500/30 bg-red-500/10 text-red-400"
                            }`}
                        >
                            {nameMsg.ok ? (
                                <CheckCircle2 size={14} />
                            ) : (
                                <AlertCircle size={14} />
                            )}
                            <span>{nameMsg.text}</span>
                        </div>
                    )}
                </form>

                {/* Credentials Grid: Email & Password */}
                <div className="grid grid-cols-1 gap-3 pt-1">
                    {/* Email Address Card */}
                    <div className="p-4 rounded-xl border border-white/10 bg-[#030712]/60 hover:border-cyan-400/30 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="h-10 w-10 rounded-lg bg-cyan-400/10 border border-cyan-400/20 flex items-center justify-center text-cyan-400 shrink-0">
                                <Mail size={18} />
                            </div>
                            <div className="min-w-0">
                                <strong className="block font-mono text-xs text-white">
                                    Email Address
                                </strong>
                                <span className="font-mono text-[11px] text-white/50 truncate block">
                                    {email}
                                </span>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            {isPasswordProvider ? (
                                <button
                                    type="button"
                                    onClick={() => setChangeEmailOpen(true)}
                                    className="px-3.5 py-1.5 rounded-lg border border-cyan-400/30 bg-cyan-400/10 text-cyan-400 font-mono text-xs font-semibold hover:bg-cyan-400/20 hover:border-cyan-400/50 hover:shadow-[0_0_12px_rgba(6,182,212,0.25)] transition cursor-pointer"
                                >
                                    Change Email
                                </button>
                            ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-white/10 bg-white/5 font-mono text-[11px] text-white/40">
                                    <Lock size={11} />
                                    <span>Managed by {signInProvider}</span>
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Password Card */}
                    <div className="p-4 rounded-xl border border-white/10 bg-[#030712]/60 hover:border-cyan-400/30 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="h-10 w-10 rounded-lg bg-cyan-400/10 border border-cyan-400/20 flex items-center justify-center text-cyan-400 shrink-0">
                                {isPasswordProvider ? <KeyRound size={18} /> : <Shield size={18} />}
                            </div>
                            <div className="min-w-0">
                                <strong className="block font-mono text-xs text-white">
                                    {isPasswordProvider ? "Password" : `Sign-in Provider: ${signInProvider}`}
                                </strong>
                                <span className="font-mono text-[11px] text-white/50 truncate block">
                                    {isPasswordProvider
                                        ? "•••••••••••• (Encrypted)"
                                        : "Password and security are managed by your provider."}
                                </span>
                            </div>
                        </div>
                        {isPasswordProvider && (
                            <div className="flex items-center gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setChangePasswordOpen(true)}
                                    className="px-3.5 py-1.5 rounded-lg border border-cyan-400/30 bg-cyan-400/10 text-cyan-400 font-mono text-xs font-semibold hover:bg-cyan-400/20 hover:border-cyan-400/50 hover:shadow-[0_0_12px_rgba(6,182,212,0.25)] transition cursor-pointer"
                                >
                                    Change Password
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Additional info metadata */}
                <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 font-mono text-xs text-white/40">
                    <span>
                        Sign-in Provider: <strong className="text-white/80">{signInProvider}</strong>
                    </span>
                    {memberSince && (
                        <span>
                            Member Since: <strong className="text-white/80">{memberSince}</strong>
                        </span>
                    )}
                </div>
            </div>

            {/* Change Email Modal */}
            <ChangeEmailModal
                open={changeEmailOpen}
                currentEmail={email}
                onClose={() => setChangeEmailOpen(false)}
                onSuccess={(newEmail, msg) => {
                    setProfileDoc((curr) => (curr ? { ...curr, email: newEmail } : curr));
                    setAccountMsg({
                        ok: true,
                        text: msg || `Email updated to ${newEmail} successfully.`,
                    });
                    setTimeout(() => setAccountMsg(null), 5000);
                }}
            />

            {/* Change Password Modal */}
            <ChangePasswordModal
                open={changePasswordOpen}
                onClose={() => setChangePasswordOpen(false)}
                onSuccess={() => {
                    setAccountMsg({
                        ok: true,
                        text: "Password updated successfully.",
                    });
                    setTimeout(() => setAccountMsg(null), 5000);
                }}
            />
        </div>
    );
}
