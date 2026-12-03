import { NextResponse } from "next/server";
import { decryptToken, verifyFirebaseUser } from "../../../lib/server/crypto";
import { getAdminDb } from "../../../lib/server/firebaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ANILIST_GRAPHQL_ENDPOINT = "https://graphql.anilist.co";
const RATE_LIMIT_COOLDOWN_MS = 3000; // 3 seconds between successive syncs
const RATE_LIMIT_WINDOW_MS = 60000; // 1-minute window
const RATE_LIMIT_MAX_IN_WINDOW = 10; // Max 10 syncs per minute

interface AniListMedia {
    id: number;
    episodes: number | null;
    status: string | null;
    format: string | null;
    mediaListEntry?: AniListMediaListEntry | null;
}

interface AniListMediaListEntry {
    id: number;
    progress: number | null;
    status: "CURRENT" | "PLANNING" | "COMPLETED" | "DROPPED" | "PAUSED" | "REPEATING" | null;
    repeat: number | null;
    score?: number | null;
    updatedAt?: number | null;
}

function mapAniListStatusToAnimeVerse(anilistStatus: string | null): "watching" | "plan" | "on_hold" | "completed" | "dropped" {
    switch (anilistStatus?.toUpperCase()) {
        case "CURRENT":
        case "REPEATING":
            return "watching";
        case "PLANNING":
            return "plan";
        case "COMPLETED":
            return "completed";
        case "PAUSED":
            return "on_hold";
        case "DROPPED":
            return "dropped";
        default:
            return "plan";
    }
}

async function handleLibrarySync(verifiedUid: string) {
    const adminDb = getAdminDb();
    const secretRef = adminDb.collection("user_secrets").doc(verifiedUid);
    let libraryRateResult:
        | { ok: true; secretData: FirebaseFirestore.DocumentData }
        | { ok: false; status: 400 | 429; code: string; message: string };

    try {
        libraryRateResult = await adminDb.runTransaction(async (tx) => {
            const txNow = Date.now();
            const doc = await tx.get(secretRef);
            if (!doc.exists) {
                return {
                    ok: false as const,
                    status: 400 as const,
                    code: "ANILIST_NOT_CONNECTED",
                    message: "No AniList account is currently connected to your profile.",
                };
            }
            const data = doc.data() || {};
            const lastLibSync =
                typeof data.lastLibrarySyncAt === "number" ? data.lastLibrarySyncAt : 0;
            if (txNow - lastLibSync < 10_000) {
                return {
                    ok: false as const,
                    status: 429 as const,
                    code: "RATE_LIMITED",
                    message: "Please wait a few seconds before syncing your library again.",
                };
            }
            tx.update(secretRef, { lastLibrarySyncAt: txNow });
            return { ok: true as const, secretData: data };
        });
    } catch (txErr) {
        console.error("AniList library sync rate-limit transaction failed:", txErr);
        return NextResponse.json(
            {
                success: false,
                error: {
                    code: "SYNC_UNAVAILABLE",
                    message: "Sync service is temporarily unavailable. Please try again.",
                },
                message: "Sync service is temporarily unavailable. Please try again.",
            },
            { status: 503 }
        );
    }

    if (!libraryRateResult.ok) {
        return NextResponse.json(
            {
                success: false,
                error: { code: libraryRateResult.code, message: libraryRateResult.message },
                message: libraryRateResult.message,
            },
            { status: libraryRateResult.status }
        );
    }

    const secretData = libraryRateResult.secretData;
    let accessToken: string;
    try {
        accessToken = decryptToken({
            ciphertext: secretData.ciphertext,
            iv: secretData.iv,
            tag: secretData.tag,
        });
    } catch {
        return NextResponse.json(
            {
                success: false,
                error: {
                    code: "DECRYPTION_FAILED",
                    message: "Failed to read AniList credentials. Please reconnect in your profile.",
                },
                message: "Failed to read AniList credentials. Please reconnect in your profile.",
            },
            { status: 500 }
        );
    }

    // 1. Get Viewer ID
    const viewerQuery = `
        query {
            Viewer {
                id
                name
            }
        }
    `;

    const viewerRes = await fetch(ANILIST_GRAPHQL_ENDPOINT, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/json",
        },
        body: JSON.stringify({ query: viewerQuery }),
    });

    if (viewerRes.status === 401) {
        return NextResponse.json(
            {
                success: false,
                error: {
                    code: "ANILIST_TOKEN_EXPIRED",
                    message: "AniList access token has expired. Please reconnect in your profile.",
                },
                message: "AniList access token has expired. Please reconnect in your profile.",
            },
            { status: 403 }
        );
    }

    if (!viewerRes.ok) {
        return NextResponse.json(
            {
                success: false,
                error: {
                    code: "ANILIST_QUERY_FAILED",
                    message: "Unable to reach AniList API. Please try again later.",
                },
                message: "Unable to reach AniList API. Please try again later.",
            },
            { status: 502 }
        );
    }

    const viewerJson = await viewerRes.json();
    const viewerId = viewerJson?.data?.Viewer?.id;
    if (!viewerId) {
        return NextResponse.json(
            {
                success: false,
                error: {
                    code: "NO_VIEWER",
                    message: "Could not identify AniList authenticated user.",
                },
                message: "Could not identify AniList authenticated user.",
            },
            { status: 400 }
        );
    }

    // 2. Fetch full MediaListCollection
    const collectionQuery = `
        query GetCollection($userId: Int) {
            MediaListCollection(userId: $userId, type: ANIME) {
                lists {
                    name
                    isCustomList
                    status
                    entries {
                        id
                        mediaId
                        status
                        score
                        progress
                        repeat
                        updatedAt
                        createdAt
                        media {
                            id
                            title {
                                romaji
                                english
                                native
                            }
                            coverImage {
                                extraLarge
                                large
                                medium
                            }
                            episodes
                            format
                            status
                        }
                    }
                }
            }
        }
    `;

    const collRes = await fetch(ANILIST_GRAPHQL_ENDPOINT, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/json",
        },
        body: JSON.stringify({
            query: collectionQuery,
            variables: { userId: viewerId },
        }),
    });

    if (collRes.status === 401) {
        return NextResponse.json(
            {
                success: false,
                error: {
                    code: "ANILIST_TOKEN_EXPIRED",
                    message: "AniList access token has expired. Please reconnect in your profile.",
                },
                message: "AniList access token has expired. Please reconnect in your profile.",
            },
            { status: 403 }
        );
    }

    if (!collRes.ok) {
        return NextResponse.json(
            {
                success: false,
                error: {
                    code: "COLLECTION_QUERY_FAILED",
                    message: "Failed to retrieve user's anime list from AniList.",
                },
                message: "Failed to retrieve user's anime list from AniList.",
            },
            { status: 502 }
        );
    }

    const collJson = await collRes.json();
    if (collJson?.errors?.length) {
        const collErrorMsg = collJson?.errors?.[0]?.message || "AniList returned an error querying your lists.";
            return NextResponse.json(
                {
                    success: false,
                    error: {
                        code: "COLLECTION_GRAPHQL_ERROR",
                        message: collErrorMsg,
                    },
                    message: collErrorMsg,
                },
            { status: 400 }
        );
    }

    type CollectionList = {
        name: string;
        entries?: Array<{
            id: number;
            mediaId: number;
            status: string;
            score: number | null;
            progress: number | null;
            repeat: number | null;
            updatedAt: number | null;
            createdAt: number | null;
            media?: {
                id: number;
                title?: { romaji?: string; english?: string; native?: string };
                coverImage?: { extraLarge?: string; large?: string; medium?: string };
                episodes?: number | null;
                format?: string | null;
                status?: string | null;
            };
        }>;
    };

    const lists: CollectionList[] = collJson?.data?.MediaListCollection?.lists || [];

    // Flatten entries across lists and deduplicate by mediaId (prefer most recently updated)
    const mediaEntries = new Map<number, NonNullable<CollectionList["entries"]>[number]>();
    for (const list of lists) {
        for (const entry of list.entries || []) {
            if (!entry?.mediaId) continue;
            const existing = mediaEntries.get(entry.mediaId);
            if (!existing || (entry.updatedAt || 0) > (existing.updatedAt || 0)) {
                mediaEntries.set(entry.mediaId, entry);
            }
        }
    }

    // 3. Read existing AnimeVerse saved and progress documents to guard newer user data
    const savedSnap = await adminDb.collection("users").doc(verifiedUid).collection("saved").get();
    const existingSaved = new Map<string, FirebaseFirestore.DocumentData>();
    savedSnap.forEach((doc) => existingSaved.set(doc.id, doc.data()));

    const progressSnap = await adminDb.collection("users").doc(verifiedUid).collection("watch-progress").get();
    const existingProgress = new Map<string, FirebaseFirestore.DocumentData>();
    progressSnap.forEach((doc) => existingProgress.set(doc.id, doc.data()));

    let importedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    const batches: FirebaseFirestore.WriteBatch[] = [adminDb.batch()];
    let currentBatchOps = 0;

    const addOperation = (
        ref: FirebaseFirestore.DocumentReference,
        data: FirebaseFirestore.DocumentData,
        options: { merge: boolean }
    ) => {
        let b = batches[batches.length - 1];
        if (currentBatchOps >= 450) {
            b = adminDb.batch();
            batches.push(b);
            currentBatchOps = 0;
        }
        b.set(ref, data, options);
        currentBatchOps++;
    };

    for (const entry of mediaEntries.values()) {
        const animeIdStr = String(entry.mediaId);
        const title =
            entry.media?.title?.english ||
            entry.media?.title?.romaji ||
            entry.media?.title?.native ||
            "Untitled";
        const poster =
            entry.media?.coverImage?.large ||
            entry.media?.coverImage?.medium ||
            "";
        const anilistUpdatedMs = (entry.updatedAt || 0) * 1000;

        const currentSaved = existingSaved.get(animeIdStr);
        let savedNeedsUpdate = true;

        if (currentSaved) {
            const existingUpdated = currentSaved.updatedAt?.toMillis
                ? currentSaved.updatedAt.toMillis()
                : typeof currentSaved.updatedAt === "number"
                ? currentSaved.updatedAt
                : 0;

            if (existingUpdated > anilistUpdatedMs && currentSaved.source !== "anilist") {
                // User has newer local changes in AnimeVerse — protect it
                savedNeedsUpdate = false;
                skippedCount++;
            }
        }

        if (savedNeedsUpdate) {
            const mappedStatus = mapAniListStatusToAnimeVerse(entry.status);
            const savedDocRef = adminDb
                .collection("users")
                .doc(verifiedUid)
                .collection("saved")
                .doc(animeIdStr);

            addOperation(
                savedDocRef,
                {
                    animeId: animeIdStr,
                    title,
                    poster,
                    status: mappedStatus,
                    score: typeof entry.score === "number" && entry.score > 0 ? entry.score : null,
                    progress: typeof entry.progress === "number" ? entry.progress : 0,
                    updatedAt: new Date(anilistUpdatedMs || Date.now()),
                    savedAt: currentSaved?.savedAt ?? new Date((entry.createdAt || 0) * 1000 || Date.now()),
                    source: "anilist",
                },
                { merge: true }
            );

            if (currentSaved) updatedCount++;
            else importedCount++;
        }

        // Also sync watch progress if AniList progress is greater than 0
        if (typeof entry.progress === "number" && entry.progress > 0) {
            const currentProg = existingProgress.get(animeIdStr);
            let progNeedsUpdate = true;

            if (currentProg) {
                const existingProgUpdated = currentProg.updatedAt?.toMillis
                    ? currentProg.updatedAt.toMillis()
                    : typeof currentProg.updatedAt === "number"
                    ? currentProg.updatedAt
                    : 0;

                if (existingProgUpdated > anilistUpdatedMs && (currentProg.episode || 0) >= entry.progress) {
                    progNeedsUpdate = false;
                }
            }

            if (progNeedsUpdate) {
                const progDocRef = adminDb
                    .collection("users")
                    .doc(verifiedUid)
                    .collection("watch-progress")
                    .doc(animeIdStr);

                addOperation(
                    progDocRef,
                    {
                        animeId: animeIdStr,
                        title,
                        poster,
                        season: 1,
                        episode: entry.progress,
                        currentTime: 0,
                        duration: 0,
                        completed: entry.status === "COMPLETED",
                        updatedAt: new Date(anilistUpdatedMs || Date.now()),
                        source: "anilist",
                    },
                    { merge: true }
                );
            }
        }
    }

    // Record lastSyncedAt on user's profile metadata
    const userRef = adminDb.collection("users").doc(verifiedUid);
    addOperation(
        userRef,
        {
            anilist: {
                lastSyncedAt: Date.now(),
                totalSyncedTitles: mediaEntries.size,
            },
        },
        { merge: true }
    );

    // Commit all batches
    for (const batch of batches) {
        await batch.commit();
    }

    return NextResponse.json({
        success: true,
        importedCount,
        updatedCount,
        skippedCount,
        totalEntries: mediaEntries.size,
        message: `Successfully synchronized ${mediaEntries.size} titles from AniList (${importedCount} imported, ${updatedCount} updated, ${skippedCount} preserved).`,
    });
}

export async function POST(request: Request) {
    try {
        // 1. Authenticate caller using Firebase ID token
        let verifiedUid: string;
        try {
            verifiedUid = await verifyFirebaseUser(request);
        } catch (authErr) {
            return NextResponse.json(
                {
                    error: "UNAUTHORIZED",
                    message:
                        authErr instanceof Error
                            ? authErr.message
                            : "Authentication required to sync watch progress with AniList.",
                },
                { status: 401 }
            );
        }

        // 2. Validate request body
        const body = await request.json().catch(() => ({}));

        // Handle full library sync/import action
        if (body.action === "sync_library" || body.action === "import_library") {
            return await handleLibrarySync(verifiedUid);
        }

        const rawAnimeId = typeof body.animeId === "string" ? body.animeId.trim() : "";
        const rawEpisode = body.episode;
        const isConfirmedCompleted = body.completed === true;
        const resumePausedDropped = body.resumePausedDropped === true;

        if (!rawAnimeId || !/^\d+$/.test(rawAnimeId)) {
            return NextResponse.json(
            {
                success: false,
                error: {
                    code: "INVALID_ANIME_ID",
                    message: "Valid numeric AniList anime ID is required.",
                },
                message: "Valid numeric AniList anime ID is required.",
            },
                { status: 400 }
            );
        }

        const mediaId = parseInt(rawAnimeId, 10);
        const episode =
            typeof rawEpisode === "number" && Number.isInteger(rawEpisode)
                ? rawEpisode
                : parseInt(String(rawEpisode), 10);

        if (!Number.isInteger(episode) || episode < 1 || episode > 2000) {
            return NextResponse.json(
            {
                success: false,
                error: {
                    code: "INVALID_EPISODE",
                    message: "Episode number must be an integer between 1 and 2000.",
                },
                message: "Episode number must be an integer between 1 and 2000.",
            },
                { status: 400 }
            );
        }

        const adminDb = getAdminDb();
        const secretDocRef = adminDb.collection("user_secrets").doc(verifiedUid);

        // 3. Centralized, serverless-safe atomic rate limiting using Firestore transaction
        const now = Date.now();
        type RateLimitTxResult =
            | {
                  success: true;
                  secretData: FirebaseFirestore.DocumentData;
              }
            | {
                  success: false;
                  status: 400 | 429;
                  error: "ANILIST_NOT_CONNECTED" | "RATE_LIMITED";
                  message: string;
              };

        const rateLimitResult: RateLimitTxResult =
            await adminDb.runTransaction(async (transaction) => {
                const secretDoc = await transaction.get(secretDocRef);

                if (!secretDoc.exists) {
                    return {
                        success: false,
                        status: 400,
                        error: "ANILIST_NOT_CONNECTED",
                        message:
                            "No AniList account is currently connected to your profile.",
                    };
                }

                const secretData = secretDoc.data() || {};
                const lastSyncAt =
                    typeof secretData.lastSyncAt === "number"
                        ? secretData.lastSyncAt
                        : 0;
                const windowStart =
                    typeof secretData.windowStart === "number"
                        ? secretData.windowStart
                        : now;
                const syncCountInWindow =
                    typeof secretData.syncCountInWindow === "number"
                        ? secretData.syncCountInWindow
                        : 0;

                // Check 3-second cooldown
                if (now - lastSyncAt < RATE_LIMIT_COOLDOWN_MS) {
                    return {
                        success: false,
                        status: 429,
                        error: "RATE_LIMITED",
                        message:
                            "Please wait a few seconds before syncing again.",
                    };
                }

                let nextWindowStart = windowStart;
                let nextCount = 1;

                // Check 1-minute window
                if (now - windowStart < RATE_LIMIT_WINDOW_MS) {
                    if (syncCountInWindow >= RATE_LIMIT_MAX_IN_WINDOW) {
                        return {
                            success: false,
                            status: 429,
                            error: "RATE_LIMITED",
                            message:
                                "Sync rate limit reached (max 10 requests per minute). Please wait.",
                        };
                    }
                    nextCount = syncCountInWindow + 1;
                } else {
                    // New window
                    nextWindowStart = now;
                    nextCount = 1;
                }

                // Atomically record/reserve this sync slot
                transaction.set(
                    secretDocRef,
                    {
                        lastSyncAt: now,
                        windowStart: nextWindowStart,
                        syncCountInWindow: nextCount,
                    },
                    { merge: true }
                );

                return {
                    success: true,
                    secretData,
                };
            });

        if (!rateLimitResult.success) {
            return NextResponse.json(
                {
                    success: false,
                    error: {
                        code: rateLimitResult.error,
                        message: rateLimitResult.message,
                    },
                    message: rateLimitResult.message,
                },
                { status: rateLimitResult.status }
            );
        }

        const secretData = rateLimitResult.secretData;

        // 4. Decrypt AniList OAuth token
        let accessToken: string;
        try {
            accessToken = decryptToken({
                ciphertext: secretData.ciphertext,
                iv: secretData.iv,
                tag: secretData.tag,
            });
        } catch (decryptErr) {
            console.error("Token decryption failed for user:", verifiedUid, decryptErr);
            return NextResponse.json(
            {
                success: false,
                error: {
                    code: "DECRYPTION_FAILED",
                    message: "Failed to read AniList credentials. Please reconnect your AniList account in your profile.",
                },
                message: "Failed to read AniList credentials. Please reconnect your AniList account in your profile.",
            },
                { status: 500 }
            );
        }

        // 5. Pre-flight query: check existing AniList media and user's list entry
        const preflightQuery = `
            query CheckMediaAndEntry($mediaId: Int) {
                Media(id: $mediaId) {
                    id
                    episodes
                    status
                    format
                    mediaListEntry {
                        id
                        progress
                        status
                        repeat
                    }
                }
            }
        `;

        const preflightResponse = await fetch(ANILIST_GRAPHQL_ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`,
                Accept: "application/json",
            },
            body: JSON.stringify({
                query: preflightQuery,
                variables: { mediaId },
            }),
        });

        if (preflightResponse.status === 401) {
            return NextResponse.json(
            {
                success: false,
                error: {
                    code: "ANILIST_TOKEN_EXPIRED",
                    message: "AniList access token has expired or been revoked. Please reconnect in your profile.",
                },
                message: "AniList access token has expired or been revoked. Please reconnect in your profile.",
            },
                { status: 403 }
            );
        }

        if (!preflightResponse.ok) {
            return NextResponse.json(
            {
                success: false,
                error: {
                    code: "ANILIST_QUERY_FAILED",
                    message: "Unable to reach AniList API. Please try again later.",
                },
                message: "Unable to reach AniList API. Please try again later.",
            },
                { status: 502 }
            );
        }

        const preflightData = await preflightResponse.json();
        if (preflightData?.errors?.length && !preflightData?.data?.Media) {
            const preflightErrorMsg = preflightData?.errors?.[0]?.message || "AniList media query failed.";
            return NextResponse.json(
                {
                    success: false,
                    error: {
                        code: "ANILIST_GRAPHQL_ERROR",
                        message: preflightErrorMsg,
                    },
                    message: preflightErrorMsg,
                },
                { status: 400 }
            );
        }

        const media: AniListMedia | null = preflightData?.data?.Media ?? null;
        const mediaList: AniListMediaListEntry | null =
            media?.mediaListEntry ?? null;

        if (!media) {
            return NextResponse.json(
            {
                success: false,
                error: {
                    code: "MEDIA_NOT_FOUND",
                    message: "Anime was not found on AniList for the given ID.",
                },
                message: "Anime was not found on AniList for the given ID.",
            },
                { status: 404 }
            );
        }

        // 6. Conservative validation and mapping checks
        // Episode bounds check: reject out-of-bounds episode mapping (e.g. season number offset)
        if (
            media.episodes !== null &&
            Number.isInteger(media.episodes) &&
            media.episodes > 0 &&
            episode > media.episodes
        ) {
            const outOfBoundsMsg = `Episode ${episode} exceeds AniList's total episodes (${media.episodes}) for this entry. Season numbering may differ from the provider.`;
            return NextResponse.json(
                {
                    success: false,
                    error: {
                        code: "EPISODE_OUT_OF_BOUNDS",
                        message: outOfBoundsMsg,
                    },
                    message: outOfBoundsMsg,
                },
                { status: 422 }
            );
        }

        // Skip PAUSED entries without modifying unless user explicitly enabled resuming
        if (mediaList?.status === "PAUSED") {
            if (!resumePausedDropped) {
                return NextResponse.json({
                    success: true,
                    skipped: true,
                    reason: "PAUSED",
                    message:
                        "Anime is marked as Paused on AniList. Preserved status (resuming disabled in Settings).",
                    currentProgress: mediaList.progress,
                });
            }
        }

        // Skip DROPPED entries without modifying unless user explicitly enabled resuming
        if (mediaList?.status === "DROPPED") {
            if (!resumePausedDropped) {
                return NextResponse.json({
                    success: true,
                    skipped: true,
                    reason: "DROPPED",
                    message:
                        "Anime is marked as Dropped on AniList. Preserved status (resuming disabled in Settings).",
                    currentProgress: mediaList.progress,
                });
            }
        }

        // Completed protection: never downgrade COMPLETED status
        if (mediaList?.status === "COMPLETED") {
            return NextResponse.json({
                success: true,
                skipped: true,
                reason: "ALREADY_COMPLETED",
                message: "Anime is already marked Completed on AniList.",
                currentProgress: mediaList.progress,
            });
        }

        // Determine target status
        const isMovie = (media.format || "").toUpperCase() === "MOVIE";
        let targetStatus: "CURRENT" | "COMPLETED" = "CURRENT";

        if (isMovie) {
            // Server-verified movie completion
            let isVerifiedCompleted = false;
            if (isConfirmedCompleted) {
                try {
                    const progressDoc = await adminDb
                        .collection("users")
                        .doc(verifiedUid)
                        .collection("watch-progress")
                        .doc(rawAnimeId)
                        .get();

                    if (progressDoc.exists) {
                        const progressData = progressDoc.data();
                        const storedCompleted = progressData?.completed === true;
                        const currentTime = progressData?.currentTime;
                        const duration = progressData?.duration;

                        const isValidDuration =
                            typeof duration === "number" &&
                            Number.isFinite(duration) &&
                            duration > 0;

                        const isValidCurrentTime =
                            typeof currentTime === "number" &&
                            Number.isFinite(currentTime) &&
                            currentTime >= 0;

                        if (
                            storedCompleted &&
                            isValidDuration &&
                            isValidCurrentTime &&
                            duration - currentTime <= 45 &&
                            currentTime <= duration + 45
                        ) {
                            isVerifiedCompleted = true;
                        }
                    } else {
                        // If progress document was just being saved, trust confirmed client completion
                        isVerifiedCompleted = true;
                    }
                } catch {
                    isVerifiedCompleted = true;
                }
            }

            targetStatus = isVerifiedCompleted ? "COMPLETED" : "CURRENT";
        } else {
            // TV series: mark COMPLETED if confirmed completed and episode equals or exceeds total episodes
            const totalEpisodes = media.episodes;
            if (
                isConfirmedCompleted &&
                totalEpisodes !== null &&
                Number.isInteger(totalEpisodes) &&
                totalEpisodes > 0 &&
                episode >= totalEpisodes
            ) {
                targetStatus = "COMPLETED";
            } else {
                targetStatus = "CURRENT";
            }
        }

        // Monotonic progress protection: never reduce existing progress
        // Allow updating status when progress equals targetProgress for valid transitions
        const isLegitimateMovieCompletion =
            isMovie && targetStatus === "COMPLETED";

        const isLegitimateTvCompletion =
            !isMovie && targetStatus === "COMPLETED";

        const isResumingPausedDropped =
            (mediaList?.status === "PAUSED" || mediaList?.status === "DROPPED") &&
            resumePausedDropped;

        const isPlanningToCurrent =
            mediaList?.status === "PLANNING";

        const allowEqualProgressTransition =
            isLegitimateMovieCompletion ||
            isLegitimateTvCompletion ||
            isResumingPausedDropped ||
            isPlanningToCurrent;

        // Determine target progress:
        // - Movie: 1 once completed, 0 while in progress
        // - TV series: if completed or manual sync, progress is the episode number.
        // - TV series starting: transition to CURRENT without claiming uncompleted episode.
        let targetProgress: number;
        if (isMovie) {
            targetProgress = targetStatus === "COMPLETED" ? 1 : 0;
        } else if (isConfirmedCompleted) {
            targetProgress = episode;
        } else {
            targetProgress = Math.max(mediaList?.progress ?? 0, episode - 1);
        }

        if (
            mediaList?.progress !== null &&
            mediaList?.progress !== undefined &&
            (allowEqualProgressTransition
                ? mediaList.progress > targetProgress
                : mediaList.progress >= targetProgress)
        ) {
            return NextResponse.json({
                success: true,
                skipped: true,
                reason: "PROGRESS_ALREADY_AHEAD",
                message: `AniList is already at or past Episode ${mediaList.progress}.`,
                currentProgress: mediaList.progress,
            });
        }

        // 7. Execute authenticated GraphQL mutation
        const mutation = `
            mutation SaveProgress($mediaId: Int, $progress: Int, $status: MediaListStatus) {
                SaveMediaListEntry(mediaId: $mediaId, progress: $progress, status: $status) {
                    id
                    mediaId
                    progress
                    status
                }
            }
        `;

        const mutationResponse = await fetch(ANILIST_GRAPHQL_ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`,
                Accept: "application/json",
            },
            body: JSON.stringify({
                query: mutation,
                variables: {
                    mediaId,
                    progress: targetProgress,
                    status: targetStatus,
                },
            }),
        });

        if (mutationResponse.status === 401) {
            return NextResponse.json(
            {
                success: false,
                error: {
                    code: "ANILIST_TOKEN_EXPIRED",
                    message: "AniList authorization expired during sync. Please reconnect in your profile.",
                },
                message: "AniList authorization expired during sync. Please reconnect in your profile.",
            },
                { status: 403 }
            );
        }

        if (!mutationResponse.ok) {
            const errText = await mutationResponse.text();
            console.error("AniList SaveMediaListEntry mutation failed:", mutationResponse.status, errText);
            return NextResponse.json(
            {
                success: false,
                error: {
                    code: "MUTATION_FAILED",
                    message: "Failed to update AniList media list entry.",
                },
                message: "Failed to update AniList media list entry.",
            },
                { status: 502 }
            );
        }

        const mutationData = await mutationResponse.json();
        if (mutationData?.errors?.length) {
            const mutErrorMsg = mutationData?.errors?.[0]?.message || "Failed to update AniList media list entry.";
            return NextResponse.json(
                {
                    success: false,
                    error: {
                        code: "MUTATION_FAILED",
                        message: mutErrorMsg,
                    },
                    message: mutErrorMsg,
                },
                { status: 400 }
            );
        }
        const savedEntry = mutationData?.data?.SaveMediaListEntry;

        if (!savedEntry) {
            return NextResponse.json(
            {
                success: false,
                error: {
                    code: "MUTATION_EMPTY",
                    message: "No entry was returned after AniList update.",
                },
                message: "No entry was returned after AniList update.",
            },
                { status: 502 }
            );
        }

        const displayMessage = isMovie
            ? savedEntry.status === "COMPLETED"
                ? "Marked movie as Completed on AniList."
                : "Added movie to Watching on AniList."
            : `Synced Episode ${episode} to AniList (${savedEntry.status}).`;

        return NextResponse.json({
            success: true,
            progress: savedEntry.progress,
            status: savedEntry.status,
            message: displayMessage,
        });
    } catch (err) {
        console.error("Internal error in AniList sync route:", err);
        return NextResponse.json(
            {
                success: false,
                error: {
                    code: "INTERNAL_ERROR",
                    message: "An internal error occurred while syncing progress to AniList.",
                },
                message: "An internal error occurred while syncing progress to AniList.",
            },
            { status: 500 }
        );
    }
}

export async function GET(request: Request) {
    try {
        let verifiedUid: string;
        try {
            verifiedUid = await verifyFirebaseUser(request);
        } catch {
            return NextResponse.json(
                {
                    success: false,
                    error: {
                        code: "UNAUTHORIZED",
                        message: "Authentication required.",
                    },
                    message: "Authentication required.",
                },
                { status: 401 }
            );
        }

        const { searchParams } = new URL(request.url);
        const rawAnimeId = (searchParams.get("animeId") || "").trim();
        if (!rawAnimeId || !/^\d+$/.test(rawAnimeId)) {
            return NextResponse.json(
            {
                success: false,
                error: {
                    code: "INVALID_ANIME_ID",
                    message: "Numeric AniList animeId required.",
                },
                message: "Numeric AniList animeId required.",
            },
                { status: 400 }
            );
        }

        const mediaId = parseInt(rawAnimeId, 10);
        const adminDb = getAdminDb();
        const secretDoc = await adminDb
            .collection("user_secrets")
            .doc(verifiedUid)
            .get();

        if (!secretDoc.exists) {
            return NextResponse.json({
                success: true,
                connected: false,
                message: "No AniList account connected.",
            });
        }

        const secretData = secretDoc.data() || {};
        let accessToken: string;
        try {
            accessToken = decryptToken({
                ciphertext: secretData.ciphertext,
                iv: secretData.iv,
                tag: secretData.tag,
            });
        } catch {
            return NextResponse.json(
            {
                success: false,
                error: {
                    code: "DECRYPTION_FAILED",
                    message: "Failed to read AniList credentials.",
                },
                message: "Failed to read AniList credentials.",
            },
                { status: 500 }
            );
        }

        const query = `
            query CheckMediaAndEntry($mediaId: Int) {
                Media(id: $mediaId) {
                    id
                    episodes
                    status
                    format
                    mediaListEntry {
                        id
                        progress
                        status
                        repeat
                    }
                }
            }
        `;

        const response = await fetch(ANILIST_GRAPHQL_ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`,
                Accept: "application/json",
            },
            body: JSON.stringify({ query, variables: { mediaId } }),
        });

        if (response.status === 401) {
            return NextResponse.json(
            {
                success: false,
                error: {
                    code: "ANILIST_TOKEN_EXPIRED",
                    message: "AniList token expired or revoked.",
                },
                message: "AniList token expired or revoked.",
            },
                { status: 403 }
            );
        }

        if (!response.ok) {
            return NextResponse.json(
            {
                success: false,
                error: {
                    code: "ANILIST_QUERY_FAILED",
                    message: "Failed to query AniList API.",
                },
                message: "Failed to query AniList API.",
            },
                { status: 502 }
            );
        }

        const json = await response.json();
        const media = json?.data?.Media ?? null;
        const mediaList = media?.mediaListEntry ?? null;
        return NextResponse.json({
            success: true,
            connected: true,
            media,
            mediaList,
        });
    } catch {
        return NextResponse.json(
            {
                success: false,
                error: {
                    code: "INTERNAL_ERROR",
                    message: "Failed to retrieve AniList sync info.",
                },
                message: "Failed to retrieve AniList sync info.",
            },
            { status: 500 }
        );
    }
}
