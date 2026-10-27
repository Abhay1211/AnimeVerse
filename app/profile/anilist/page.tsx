"use client";

import {
    AlertCircle,
    Check,
    CheckCircle2,
    ExternalLink,
    Link2,
    User as UserIcon,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, useRef } from "react";

import ConfirmModal from "../../components/ConfirmModal";
import {
    disconnectAniList,
    exchangeAniListCode,
    getAniListAuthUrl,
    getAniListResumePausedDropped,
    saveAniListConnection,
    setAniListResumePausedDropped,
} from "../../lib/anilistAuth";
import {
    fetchUserProfileData,
    type UserProfileData,
} from "../../lib/profileStorage";
import { useAuthUser } from "../../lib/useAuthUser";

function AniListContent() {
    const { user } = useAuthUser();
    const searchParams = useSearchParams();

    const [profileDoc, setProfileDoc] = useState<UserProfileData | null>(null);
    const [loading, setLoading] = useState(true);
    const [connectingAniList, setConnectingAniList] = useState(false);
    const [disconnecting, setDisconnecting] = useState(false);
    const [aniListError, setAniListError] = useState<string | null>(() => {
        const err = searchParams.get("error");
        return err ? decodeURIComponent(err) : null;
    });
    const [aniListSuccess, setAniListSuccess] = useState<string | null>(() => {
        return searchParams.get("connected") ? "AniList account connected successfully!" : null;
    });
    const [confirmDisconnectAniList, setConfirmDisconnectAniList] = useState(false);
    const [aniListEnvConfigured, setAniListEnvConfigured] = useState<boolean | null>(null);
    const [resumePausedDropped, setResumePausedDropped] = useState<boolean>(() => {
        return getAniListResumePausedDropped();
    });

    const handleResumePausedDroppedToggle = () => {
        const next = !resumePausedDropped;
        setResumePausedDropped(next);
        setAniListResumePausedDropped(next);
    };

    const loadProfileData = useCallback(async (uid: string) => {
        try {
            const data = await fetchUserProfileData(uid);
            if (data) setProfileDoc(data);
        } catch {
            // Keep current doc on failure
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!user) return;
        let cancelled = false;

        Promise.resolve().then(async () => {
            if (cancelled) return;
            await loadProfileData(user.uid);
        });

        return () => {
            cancelled = true;
        };
    }, [user, loadProfileData]);

    // Clean query parameters from URL history if present
    useEffect(() => {
        if (searchParams.get("error") || searchParams.get("connected")) {
            if (typeof window !== "undefined") {
                window.history.replaceState(null, "", window.location.pathname);
            }
        }
    }, [searchParams]);

    // Auto-dismiss initial success toast
    useEffect(() => {
        if (aniListSuccess) {
            const timer = setTimeout(() => setAniListSuccess(null), 4000);
            return () => clearTimeout(timer);
        }
    }, [aniListSuccess]);

    // Fallback: in case AniList redirect is registered directly to /profile/anilist
    const oauthCode = searchParams.get("code") || searchParams.get("anilist_code");
    const oauthState = searchParams.get("state") || "";
    const processedCodeRef = useRef<string | null>(null);

    useEffect(() => {
        if (!oauthCode || !user || processedCodeRef.current === oauthCode) return;
        processedCodeRef.current = oauthCode;

        const redirectUri = window.location.origin + window.location.pathname;

        if (typeof window !== "undefined") {
            window.history.replaceState(null, "", window.location.pathname);
        }

        setConnectingAniList(true);
        setAniListError(null);

        (async () => {
            try {
                const connection = await exchangeAniListCode(
                    oauthCode,
                    oauthState,
                    redirectUri
                );
                await saveAniListConnection(user.uid, connection);
                setProfileDoc((curr) => (curr ? { ...curr, anilist: connection } : null));
                setAniListSuccess(`Connected to AniList as @${connection.username}!`);
                await loadProfileData(user.uid);
            } catch (err) {
                setAniListError(
                    err instanceof Error ? err.message : "Failed to connect AniList account."
                );
            } finally {
                setConnectingAniList(false);
            }
        })();
    }, [oauthCode, oauthState, user, loadProfileData]);

    const anilistConnection =
        profileDoc?.anilist &&
        typeof profileDoc.anilist === "object" &&
        Boolean(profileDoc.anilist.username)
            ? profileDoc.anilist
            : null;
    const isAniListConnected = Boolean(anilistConnection);

    // Initiating OAuth with AniList:
    // Preserves the registered redirect URI (window.location.origin + "/profile")
    const handleConnectAniList = async () => {
        setAniListError(null);
        setConnectingAniList(true);

        const redirectUri = window.location.origin + "/profile";
        const status = await getAniListAuthUrl(redirectUri);

        setConnectingAniList(false);

        if (!status.configured || !status.authUrl) {
            setAniListEnvConfigured(false);
            setAniListError(
                status.message ||
                    "AniList OAuth credentials (ANILIST_CLIENT_ID / ANILIST_CLIENT_SECRET) are not yet configured."
            );
            return;
        }

        setAniListEnvConfigured(true);
        window.location.href = status.authUrl;
    };

    const handleDisconnectAniList = async () => {
        if (!user) return;
        setDisconnecting(true);
        try {
            await disconnectAniList(user.uid);
            setProfileDoc((curr) => (curr ? { ...curr, anilist: null } : null));
            setConfirmDisconnectAniList(false);
            setAniListSuccess("AniList account disconnected.");
            await loadProfileData(user.uid);
        } catch (err) {
            setAniListError(
                err instanceof Error ? err.message : "Failed to disconnect AniList account."
            );
            setConfirmDisconnectAniList(false);
        } finally {
            setDisconnecting(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="rounded-2xl border border-white/10 bg-[#060913]/90 backdrop-blur-xl p-6 sm:p-7 shadow-2xl space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                    <div className="flex items-center gap-2.5">
                        <div className="h-9 w-9 rounded-lg bg-cyan-400/15 border border-cyan-400/30 flex items-center justify-center text-cyan-400">
                            <Link2 size={19} />
                        </div>
                        <div>
                            <h1 className="font-mono text-base font-bold text-white tracking-wide">
                                AniList Connection
                            </h1>
                            <p className="font-mono text-xs text-white/45 mt-0.5">
                                Synchronize your anime watch data with your personal AniList account.
                            </p>
                        </div>
                    </div>

                    {!loading && (
                        isAniListConnected ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-cyan-400/30 bg-cyan-400/10 text-cyan-400 font-mono text-[11px] font-bold shadow-[0_0_12px_rgba(6,182,212,0.2)]">
                                <Check size={13} /> Connected
                            </span>
                        ) : (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md border border-white/10 bg-white/[0.04] text-white/50 font-mono text-[11px]">
                                Not Connected
                            </span>
                        )
                    )}
                </div>

                {/* Error feedback */}
                {aniListError && (
                    <div className="flex items-start gap-2.5 p-3.5 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 font-mono text-xs leading-relaxed">
                        <AlertCircle size={16} className="shrink-0 mt-0.5" />
                        <div className="space-y-1">
                            <p>{aniListError}</p>
                            {aniListEnvConfigured === false && (
                                <p className="text-[11px] text-red-300/80">
                                    Required environment variables: <code>ANILIST_CLIENT_ID</code> and <code>ANILIST_CLIENT_SECRET</code> in your <code>.env.local</code>.
                                </p>
                            )}
                        </div>
                    </div>
                )}

                {/* Success feedback */}
                {aniListSuccess && (
                    <div className="flex items-center gap-2 p-3 rounded-lg border border-cyan-400/30 bg-cyan-400/10 text-cyan-300 font-mono text-xs">
                        <CheckCircle2 size={15} />
                        <span>{aniListSuccess}</span>
                    </div>
                )}

                {loading ? (
                    <div className="p-8 text-center font-mono text-xs text-white/40">
                        LOADING ANILIST STATUS…
                    </div>
                ) : isAniListConnected && anilistConnection ? (
                    <>
                    {/* Connected State */}
                    <div className="p-5 sm:p-6 rounded-xl border border-white/10 bg-[#030712]/60 hover:border-cyan-400/30 transition flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                        <div className="flex items-center gap-4 min-w-0">
                            <div className="h-14 w-14 rounded-full border border-cyan-400/30 bg-neutral-900 overflow-hidden shrink-0 flex items-center justify-center shadow-[0_0_16px_rgba(6,182,212,0.15)]">
                                {anilistConnection.avatar ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={anilistConnection.avatar}
                                        alt={anilistConnection.username}
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <UserIcon size={22} className="text-white/40" />
                                )}
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <strong className="font-mono text-sm text-white truncate">
                                        {anilistConnection.username}
                                    </strong>
                                    {anilistConnection.siteUrl && (
                                        <a
                                            href={anilistConnection.siteUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-cyan-400 hover:underline inline-flex items-center gap-0.5 font-mono text-[11px] shrink-0"
                                        >
                                            <span>Profile</span>
                                            <ExternalLink size={11} />
                                        </a>
                                    )}
                                </div>
                                <span className="font-mono text-xs text-white/60 block mt-0.5">
                                    @{anilistConnection.username}
                                </span>
                                <span className="font-mono text-[11px] text-cyan-400/90 block mt-1">
                                    AniList account connected
                                    {anilistConnection.id ? ` · ID: ${anilistConnection.id}` : ""}
                                    {anilistConnection.connectedAt ? ` · Linked ${new Date(anilistConnection.connectedAt).toLocaleDateString()}` : ""}
                                </span>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => setConfirmDisconnectAniList(true)}
                            disabled={disconnecting}
                            className="px-4 py-2 rounded-lg border border-red-500/25 bg-red-500/10 text-red-400 hover:text-red-300 hover:bg-red-500/20 font-mono text-xs font-semibold transition cursor-pointer self-start sm:self-auto shrink-0 disabled:opacity-50"
                        >
                            {disconnecting ? "Disconnecting…" : "Disconnect AniList"}
                        </button>
                    </div>

                    {/* Sync Preference: Resume Paused / Dropped */}
                    <div className="p-4 sm:p-5 rounded-xl border border-white/10 bg-[#030712]/60 flex items-center justify-between gap-4">
                        <div className="space-y-1 max-w-xl">
                            <strong className="block font-mono text-xs text-white">
                                Auto-Resume Paused & Dropped Anime
                            </strong>
                            <span className="font-mono text-[11px] text-white/50 leading-relaxed block">
                                When enabled, watching an anime marked as Paused or Dropped on AniList will automatically transition its status back to Watching (Current). When disabled, Paused and Dropped entries are strictly preserved.
                            </span>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={resumePausedDropped}
                            onClick={handleResumePausedDroppedToggle}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                resumePausedDropped ? "bg-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.5)]" : "bg-neutral-800"
                            }`}
                        >
                            <span
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-black shadow ring-0 transition duration-200 ease-in-out ${
                                    resumePausedDropped ? "translate-x-5" : "translate-x-0"
                                }`}
                            />
                        </button>
                    </div>
                    </>
                ) : (
                    /* Disconnected State */
                    <div className="p-6 rounded-xl border border-white/10 bg-[#030712]/60 space-y-4">
                        <p className="font-mono text-xs text-white/60 leading-relaxed max-w-xl">
                            Link your AniList account to synchronize your anime data. Your watching status, ratings, and progress can be synced directly to your AniList profile.
                        </p>

                        <button
                            type="button"
                            onClick={handleConnectAniList}
                            disabled={connectingAniList}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-400 text-black font-mono text-xs font-bold hover:bg-cyan-300 transition shadow-[0_0_24px_rgba(6,182,212,0.4)] cursor-pointer disabled:opacity-50"
                        >
                            <Link2 size={15} />
                            <span>
                                {connectingAniList ? "Initiating Connection…" : "Connect AniList Account"}
                            </span>
                        </button>
                    </div>
                )}
            </div>

            {/* Disconnect AniList Modal */}
            <ConfirmModal
                open={confirmDisconnectAniList}
                tone="danger"
                title="Disconnect AniList Account?"
                description={`Are you sure you want to unlink your AniList account (${anilistConnection?.username ?? ""})? You can reconnect anytime.`}
                confirmLabel="Disconnect AniList"
                busyLabel="Disconnecting…"
                onConfirm={handleDisconnectAniList}
                onClose={() => setConfirmDisconnectAniList(false)}
            />
        </div>
    );
}

export default function AniListPage() {
    return (
        <Suspense
            fallback={
                <div className="py-20 text-center font-mono text-xs text-white/40">
                    LOADING ANILIST…
                </div>
            }
        >
            <AniListContent />
        </Suspense>
    );
}
