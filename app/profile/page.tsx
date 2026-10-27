"use client";

import {
    AlertCircle,
    Camera,
    CheckCircle2,
    Clock,
    Image as ImageIcon,
    Info,
    LogOut,
    RefreshCw,
    Shield,
    Sparkles,
    Trash2,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { signOutUser } from "../auth/authActions";
import ConfirmModal from "../components/ConfirmModal";
import { initialsFor } from "../lib/initials";
import {
    exchangeAniListCode,
    saveAniListConnection,
} from "../lib/anilistAuth";
import {
    fetchUserProfileData,
    removeProfileBanner,
    uploadProfileAvatar,
    uploadProfileBanner,
    validateImageFile,
    type UserProfileData,
} from "../lib/profileStorage";
import { fetchSavedAnime } from "../lib/saved";
import { useAuthUser } from "../lib/useAuthUser";
import { fetchWatchProgress } from "../lib/watchProgress";

function ProfileContent() {
    const { user } = useAuthUser();
    const router = useRouter();
    const searchParams = useSearchParams();

    // Profile metadata
    const [profileDoc, setProfileDoc] = useState<UserProfileData | null>(null);
    const [savedCount, setSavedCount] = useState<number | null>(null);
    const [inProgressCount, setInProgressCount] = useState<number | null>(null);
    const [dataLoading, setDataLoading] = useState(true);

    // Avatar upload
    const avatarInputRef = useRef<HTMLInputElement>(null);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [avatarError, setAvatarError] = useState<string | null>(null);
    const [avatarSuccess, setAvatarSuccess] = useState(false);

    // Banner upload
    const bannerInputRef = useRef<HTMLInputElement>(null);
    const [uploadingBanner, setUploadingBanner] = useState(false);
    const [bannerError, setBannerError] = useState<string | null>(null);
    const [bannerSuccess, setBannerSuccess] = useState(false);
    const [confirmRemoveBanner, setConfirmRemoveBanner] = useState(false);

    // AniList OAuth exchange status
    const [exchangingAniList, setExchangingAniList] = useState(false);

    // Sign out modal
    const [confirmSignOut, setConfirmSignOut] = useState(false);
    const [signingOut, setSigningOut] = useState(false);

    const displayName = user?.displayName?.trim() || "AnimeVerse User";
    const email = user?.email?.trim() || profileDoc?.email?.trim() || "No email on file";
    const initials = useMemo(() => initialsFor(displayName), [displayName]);
    const photoURL = user?.photoURL || profileDoc?.photoURL || null;
    const bannerURL = profileDoc?.bannerURL || null;

    const joinDate = useMemo(() => {
        const created = user?.metadata.creationTime;
        if (!created) return null;
        const d = new Date(created);
        return Number.isNaN(d.getTime())
            ? null
            : d.toLocaleDateString(undefined, {
                  year: "numeric",
                  month: "short",
              });
    }, [user]);

    const signInProvider = useMemo(() => {
        if (!user) return "Email";
        const providers = user.providerData.map((p) =>
            p.providerId === "password" ? "Email / Password" : p.providerId
        );
        return providers.join(", ") || "Email";
    }, [user]);

    // Load user metadata and profile document
    const loadProfileData = useCallback(async (uid: string) => {
        try {
            const [docData, savedList, progressList] = await Promise.all([
                fetchUserProfileData(uid),
                fetchSavedAnime(uid),
                fetchWatchProgress(uid),
            ]);
            setProfileDoc(docData);
            setSavedCount(savedList.length);
            setInProgressCount(progressList.length);
        } catch {
            // Keep existing state on error
        } finally {
            setDataLoading(false);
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

    // Handle incoming AniList OAuth callback if query parameter ?code=... or ?anilist_code=... is present
    // Retains the registered redirect URI (window.location.origin + "/profile") and forwards to /profile/anilist
    const oauthCode = searchParams.get("code") || searchParams.get("anilist_code");
    const oauthState = searchParams.get("state") || "";
    const processedCodeRef = useRef<string | null>(null);

    useEffect(() => {
        if (!oauthCode || !user || processedCodeRef.current === oauthCode) return;
        processedCodeRef.current = oauthCode;

        const redirectUri = window.location.origin + window.location.pathname;

        // Clean URL query params to prevent duplicate requests
        if (typeof window !== "undefined") {
            window.history.replaceState(null, "", window.location.pathname);
        }

        setExchangingAniList(true);

        (async () => {
            try {
                // 1. Exchange authorization code with AniList
                const connection = await exchangeAniListCode(
                    oauthCode,
                    oauthState,
                    redirectUri
                );

                // 2. Persist connection to Firestore users/{uid}.anilist
                await saveAniListConnection(user.uid, connection);

                // 3. Seamlessly navigate to dedicated AniList section
                router.replace("/profile/anilist?connected=1");
            } catch (err) {
                const message =
                    err instanceof Error ? err.message : "Failed to connect AniList account.";
                router.replace(`/profile/anilist?error=${encodeURIComponent(message)}`);
            } finally {
                setExchangingAniList(false);
            }
        })();
    }, [oauthCode, oauthState, user, router]);

    // Handle Avatar Upload
    const handleAvatarSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !user) return;

        const validation = validateImageFile(file);
        if (!validation.ok) {
            setAvatarError(validation.error || "Invalid image.");
            return;
        }

        setUploadingAvatar(true);
        setAvatarError(null);
        setAvatarSuccess(false);

        try {
            const downloadUrl = await uploadProfileAvatar(user.uid, file);
            setProfileDoc((curr) => ({ ...curr, photoURL: downloadUrl }));
            setAvatarSuccess(true);
            setTimeout(() => setAvatarSuccess(false), 3000);
        } catch (err) {
            setAvatarError(
                err instanceof Error ? err.message : "Failed to upload avatar."
            );
        } finally {
            setUploadingAvatar(false);
            if (avatarInputRef.current) avatarInputRef.current.value = "";
        }
    };

    // Handle Banner Upload
    const handleBannerSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !user) return;

        const validation = validateImageFile(file);
        if (!validation.ok) {
            setBannerError(validation.error || "Invalid image.");
            return;
        }

        setUploadingBanner(true);
        setBannerError(null);
        setBannerSuccess(false);

        try {
            const downloadUrl = await uploadProfileBanner(user.uid, file);
            setProfileDoc((curr) => ({ ...curr, bannerURL: downloadUrl }));
            setBannerSuccess(true);
            setTimeout(() => setBannerSuccess(false), 3000);
        } catch (err) {
            setBannerError(
                err instanceof Error ? err.message : "Failed to upload banner."
            );
        } finally {
            setUploadingBanner(false);
            if (bannerInputRef.current) bannerInputRef.current.value = "";
        }
    };

    const handleRemoveBanner = async () => {
        if (!user) return;
        try {
            await removeProfileBanner(user.uid);
            setProfileDoc((curr) => ({ ...curr, bannerURL: "" }));
            setConfirmRemoveBanner(false);
            setBannerSuccess(true);
            setTimeout(() => setBannerSuccess(false), 3000);
        } catch (err) {
            setBannerError(
                err instanceof Error ? err.message : "Failed to remove banner. Please try again."
            );
            setConfirmRemoveBanner(false);
        }
    };

    const handleSignOut = async () => {
        if (signingOut) return;
        setSigningOut(true);
        const res = await signOutUser();
        if (res.status === "ok") {
            router.replace("/auth");
            return;
        }
        setSigningOut(false);
    };

    return (
        <div className="space-y-6">
            {/* Cinematic Profile Banner Layer */}
            <div className="relative w-full h-44 sm:h-56 md:h-64 rounded-2xl overflow-hidden border border-white/10 bg-neutral-950 shadow-2xl">
                {bannerURL ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={bannerURL}
                        alt="Profile Banner"
                        className="w-full h-full object-cover transition duration-700"
                    />
                ) : (
                    <div className="w-full h-full bg-gradient-to-r from-neutral-900 via-neutral-950 to-neutral-900">
                        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-cyan-950/40 via-[#060913]/70 to-[#030712]" />
                        <div className="absolute inset-0 flex items-center justify-center opacity-10">
                            <ImageIcon size={100} className="text-white" />
                        </div>
                    </div>
                )}

                {/* Subtle gradient overlays so text and cards blend seamlessly */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#030712] via-[#030712]/40 to-transparent" />
                <div className="absolute inset-0 bg-gradient-to-r from-[#030712]/60 via-transparent to-[#030712]/60" />

                {/* Banner quick indicator */}
                <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => bannerInputRef.current?.click()}
                        disabled={uploadingBanner}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-400/30 bg-[#060913]/80 text-cyan-200 hover:text-white hover:border-cyan-400 hover:bg-[#060913] backdrop-blur-md font-mono text-xs transition cursor-pointer"
                        title="Upload a custom profile banner"
                    >
                        <Camera size={13} />
                        <span>{bannerURL ? "Edit Banner" : "Add Banner"}</span>
                    </button>
                    {bannerURL && (
                        <button
                            type="button"
                            onClick={() => setConfirmRemoveBanner(true)}
                            className="flex items-center justify-center h-8 w-8 rounded-lg border border-red-500/30 bg-black/60 text-red-400 hover:text-red-300 hover:bg-red-500/20 backdrop-blur-md transition cursor-pointer"
                            title="Remove banner"
                            aria-label="Remove banner"
                        >
                            <Trash2 size={13} />
                        </button>
                    )}
                </div>
            </div>

            {/* Hidden file inputs */}
            <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleAvatarSelect}
            />
            <input
                ref={bannerInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleBannerSelect}
            />

            {/* AniList OAuth Exchanging banner */}
            {exchangingAniList && (
                <div className="flex items-center gap-3 p-4 rounded-xl border border-[#02A9FF]/30 bg-[#02A9FF]/10 text-[#02A9FF] font-mono text-xs">
                    <RefreshCw size={16} className="animate-spin shrink-0" />
                    <span>Connecting AniList account and redirecting to AniList section…</span>
                </div>
            )}

            {/* Main Profile Grid: LEFT PROFILE CARD + RIGHT CUSTOMIZATION PANEL */}
            <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)] gap-6 items-start">
                {/* ========================================================
                    LEFT: COMPACT PROFILE CARD
                    ======================================================== */}
                <div className="rounded-2xl border border-white/10 bg-[#060913]/90 backdrop-blur-xl p-6 shadow-xl space-y-6">
                    {/* Centered Avatar */}
                    <div className="flex flex-col items-center text-center">
                        <div className="relative group">
                            <div className="h-28 w-28 rounded-full border-2 border-white/20 bg-neutral-900 overflow-hidden shadow-2xl flex items-center justify-center">
                                {photoURL ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={photoURL}
                                        alt={displayName}
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <span className="font-mono text-2xl font-bold text-white tracking-widest">
                                        {initials}
                                    </span>
                                )}
                            </div>

                            {/* Camera overlay hover button */}
                            <button
                                type="button"
                                onClick={() => avatarInputRef.current?.click()}
                                disabled={uploadingAvatar}
                                className="absolute inset-0 rounded-full bg-black/60 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer backdrop-blur-[2px]"
                                title="Change profile picture"
                                aria-label="Change profile picture"
                            >
                                <Camera size={20} className="mb-0.5" />
                                <span className="font-mono text-[9px] uppercase font-bold tracking-wider">
                                    Change
                                </span>
                            </button>

                            {/* Upload spinner */}
                            {uploadingAvatar && (
                                <div className="absolute inset-0 rounded-full bg-black/75 flex items-center justify-center">
                                    <RefreshCw
                                        size={22}
                                        className="animate-spin text-white/80"
                                    />
                                </div>
                            )}
                        </div>

                        {/* Name and Handle */}
                        <div className="mt-4 space-y-1">
                            <h2 className="font-mono text-lg font-bold text-white tracking-tight">
                                {displayName}
                            </h2>
                            <p className="font-mono text-xs text-white/45 truncate max-w-[240px]">
                                {email}
                            </p>
                        </div>
                    </div>

                    <div className="h-px bg-white/10" />

                    {/* Metadata items */}
                    <div className="space-y-3 font-mono text-xs">
                        {joinDate && (
                            <div className="flex items-center justify-between py-1">
                                <span className="text-white/40 flex items-center gap-1.5">
                                    <Clock size={13} />
                                    <span>Joined</span>
                                </span>
                                <span className="font-medium text-white/85">
                                    {joinDate}
                                </span>
                            </div>
                        )}

                        <div className="flex items-center justify-between py-1">
                            <span className="text-white/40">Watch List</span>
                            <span className="font-medium text-white/85">
                                {dataLoading
                                    ? "…"
                                    : savedCount != null
                                      ? `${savedCount} titles`
                                      : "0 titles"}
                            </span>
                        </div>

                        <div className="flex items-center justify-between py-1">
                            <span className="text-white/40">In Progress</span>
                            <span className="font-medium text-white/85">
                                {dataLoading
                                    ? "…"
                                    : inProgressCount != null
                                      ? `${inProgressCount} shows`
                                      : "0 shows"}
                            </span>
                        </div>

                        <div className="flex items-center justify-between py-1">
                            <span className="text-white/40 flex items-center gap-1.5">
                                <Shield size={13} />
                                <span>Auth Provider</span>
                            </span>
                            <span className="font-medium text-white/85">
                                {signInProvider}
                            </span>
                        </div>
                    </div>

                    <div className="h-px bg-white/10" />

                    {/* Logout Button */}
                    <button
                        type="button"
                        onClick={() => setConfirmSignOut(true)}
                        className="w-full py-2.5 px-4 rounded-xl border border-red-500/25 bg-red-500/10 text-red-400 hover:text-red-300 hover:bg-red-500/20 hover:border-red-500/40 font-mono text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                    >
                        <LogOut size={14} />
                        <span>LOG OUT</span>
                    </button>
                </div>

                {/* ========================================================
                    RIGHT: PROFILE CUSTOMIZATION PANEL
                    ======================================================== */}
                <div className="space-y-6">
                    {/* General Profile Customization Card */}
                    <div className="rounded-2xl border border-white/10 bg-[#060913]/90 backdrop-blur-xl p-6 sm:p-7 shadow-xl space-y-6">
                        <div className="flex items-center justify-between pb-4 border-b border-white/10">
                            <div>
                                <h3 className="font-mono text-sm font-bold text-white uppercase tracking-wider">
                                    Profile Customization
                                </h3>
                                <p className="font-mono text-xs text-white/45 mt-0.5">
                                    Customize your avatar and profile banner images.
                                </p>
                            </div>
                        </div>

                        {/* Avatar & Banner upload feedback */}
                        {avatarError && (
                            <div className="flex items-center gap-2 p-3 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 font-mono text-xs">
                                <AlertCircle size={15} />
                                <span>{avatarError}</span>
                            </div>
                        )}
                        {avatarSuccess && (
                            <div className="flex items-center gap-2 p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 font-mono text-xs">
                                <CheckCircle2 size={15} />
                                <span>Profile picture updated successfully.</span>
                            </div>
                        )}
                        {bannerError && (
                            <div className="flex items-center gap-2 p-3 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 font-mono text-xs">
                                <AlertCircle size={15} />
                                <span>{bannerError}</span>
                            </div>
                        )}
                        {bannerSuccess && (
                            <div className="flex items-center gap-2 p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 font-mono text-xs">
                                <CheckCircle2 size={15} />
                                <span>Profile banner updated successfully.</span>
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {/* Avatar control card */}
                            <div className="p-4 rounded-xl border border-white/10 bg-white/[0.02] flex items-center justify-between gap-4">
                                <div className="flex items-center gap-3">
                                    <div className="h-12 w-12 rounded-full border border-white/20 bg-neutral-900 overflow-hidden flex items-center justify-center shrink-0">
                                        {photoURL ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                                src={photoURL}
                                                alt=""
                                                className="h-full w-full object-cover"
                                            />
                                        ) : (
                                            <span className="font-mono text-xs font-bold text-white">
                                                {initials}
                                            </span>
                                        )}
                                    </div>
                                    <div>
                                        <strong className="block font-mono text-xs text-white">
                                            Avatar
                                        </strong>
                                        <span className="font-mono text-[11px] text-white/40">
                                            JPG, PNG, WebP (Max 5MB)
                                        </span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => avatarInputRef.current?.click()}
                                    disabled={uploadingAvatar}
                                    className="px-3.5 py-1.5 rounded-lg border border-white/20 bg-white/10 text-white font-mono text-xs font-semibold hover:bg-white/20 transition cursor-pointer"
                                >
                                    {uploadingAvatar ? "Uploading…" : "Upload"}
                                </button>
                            </div>

                            {/* Banner control card */}
                            <div className="p-4 rounded-xl border border-white/10 bg-white/[0.02] flex items-center justify-between gap-4">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="h-12 w-20 rounded-lg border border-white/20 bg-neutral-900 overflow-hidden shrink-0 flex items-center justify-center">
                                        {bannerURL ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                                src={bannerURL}
                                                alt=""
                                                className="h-full w-full object-cover"
                                            />
                                        ) : (
                                            <ImageIcon size={18} className="text-white/30" />
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        <strong className="block font-mono text-xs text-white">
                                            Header Banner
                                        </strong>
                                        <span className="font-mono text-[11px] text-white/40 truncate block">
                                            {bannerURL ? "Custom banner set" : "Default cinematic art"}
                                        </span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => bannerInputRef.current?.click()}
                                        disabled={uploadingBanner}
                                        className="px-3.5 py-1.5 rounded-lg border border-white/20 bg-white/10 text-white font-mono text-xs font-semibold hover:bg-white/20 transition cursor-pointer"
                                    >
                                        {uploadingBanner ? "Uploading…" : "Change"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Image Guidelines / Recommendations Card */}
                    <div className="rounded-2xl border border-white/10 bg-[#060913]/90 backdrop-blur-xl p-6 sm:p-7 shadow-xl space-y-4">
                        <div className="flex items-center gap-2 text-white/80">
                            <Sparkles size={16} className="text-purple-400" />
                            <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                                Recommended Specifications
                            </h4>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono text-xs text-white/60">
                            <div className="p-3.5 rounded-xl border border-white/5 bg-white/[0.02] space-y-1">
                                <span className="text-white font-semibold flex items-center gap-1.5">
                                    <Info size={13} className="text-white/40" />
                                    Avatar
                                </span>
                                <p className="text-[11px] text-white/45 leading-relaxed">
                                    Square 1:1 ratio, recommended 400×400px or higher. PNG, JPG, or WebP. Max 5MB.
                                </p>
                            </div>
                            <div className="p-3.5 rounded-xl border border-white/5 bg-white/[0.02] space-y-1">
                                <span className="text-white font-semibold flex items-center gap-1.5">
                                    <Info size={13} className="text-white/40" />
                                    Header Banner
                                </span>
                                <p className="text-[11px] text-white/45 leading-relaxed">
                                    Widescreen landscape, recommended 1920×450px or 16:9 ratio. High-resolution art recommended.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Remove Banner Modal */}
            <ConfirmModal
                open={confirmRemoveBanner}
                tone="danger"
                title="Remove Custom Banner?"
                description="Your custom profile banner will be removed and reset to the default AnimeVerse background."
                confirmLabel="Remove Banner"
                busyLabel="Removing…"
                onConfirm={handleRemoveBanner}
                onClose={() => setConfirmRemoveBanner(false)}
            />

            {/* Sign Out Modal */}
            <ConfirmModal
                open={confirmSignOut}
                tone="danger"
                title="Sign Out of AnimeVerse?"
                description="Are you sure you want to sign out of your account on this device?"
                confirmLabel="Sign Out"
                busyLabel="Signing Out…"
                onConfirm={handleSignOut}
                onClose={() => setConfirmSignOut(false)}
            />
        </div>
    );
}

export default function ProfilePage() {
    return (
        <Suspense
            fallback={
                <div className="py-20 text-center font-mono text-xs text-white/40">
                    LOADING PROFILE…
                </div>
            }
        >
            <ProfileContent />
        </Suspense>
    );
}
