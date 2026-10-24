import { NextResponse } from "next/server";
import { decryptToken, verifyFirebaseUser } from "../../../lib/server/crypto";
import { getAdminDb } from "../../../lib/server/firebaseAdmin";

const ANILIST_GRAPHQL_ENDPOINT = "https://graphql.anilist.co";
const RATE_LIMIT_COOLDOWN_MS = 3000; // 3 seconds between successive syncs
const RATE_LIMIT_WINDOW_MS = 60000; // 1-minute window
const RATE_LIMIT_MAX_IN_WINDOW = 10; // Max 10 syncs per minute

interface AniListMedia {
    id: number;
    episodes: number | null;
    status: string | null;
    format: string | null;
}

interface AniListMediaListEntry {
    id: number;
    progress: number | null;
    status: "CURRENT" | "PLANNING" | "COMPLETED" | "DROPPED" | "PAUSED" | "REPEATING" | null;
    repeat: number | null;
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
        const rawAnimeId = typeof body.animeId === "string" ? body.animeId.trim() : "";
        const rawEpisode = body.episode;
        const isConfirmedCompleted = body.completed === true;
        const resumePausedDropped = body.resumePausedDropped === true;

        if (!rawAnimeId || !/^\d+$/.test(rawAnimeId)) {
            return NextResponse.json(
                {
                    error: "INVALID_ANIME_ID",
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
                    error: "INVALID_EPISODE",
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
                    error: rateLimitResult.error,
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
                    error: "DECRYPTION_FAILED",
                    message: "Failed to read AniList credentials. Please reconnect your AniList account in your profile.",
                },
                { status: 500 }
            );
        }

        // 5. Pre-flight query: check existing AniList media and list entry
        const preflightQuery = `
            query CheckMediaAndEntry($mediaId: Int) {
                Media(id: $mediaId) {
                    id
                    episodes
                    status
                    format
                }
                MediaList(mediaId: $mediaId) {
                    id
                    progress
                    status
                    repeat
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
                    error: "ANILIST_TOKEN_EXPIRED",
                    message: "AniList access token has expired or been revoked. Please reconnect in your profile.",
                },
                { status: 403 }
            );
        }

        if (!preflightResponse.ok) {
            return NextResponse.json(
                {
                    error: "ANILIST_QUERY_FAILED",
                    message: "Unable to reach AniList API. Please try again later.",
                },
                { status: 502 }
            );
        }

        const preflightData = await preflightResponse.json();
        const media: AniListMedia | null = preflightData?.data?.Media ?? null;
        const mediaList: AniListMediaListEntry | null =
            preflightData?.data?.MediaList ?? null;

        if (!media) {
            return NextResponse.json(
                {
                    error: "MEDIA_NOT_FOUND",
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
            return NextResponse.json(
                {
                    error: "EPISODE_OUT_OF_BOUNDS",
                    message: `Episode ${episode} exceeds AniList's total episodes (${media.episodes}) for this entry. Season numbering may differ from the provider.`,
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

        // Determine target status conservatively
        const isMovie = (media.format || "").toUpperCase() === "MOVIE";
        let targetStatus: "CURRENT" | "COMPLETED" = "CURRENT";

        if (isMovie) {
            // SEC-01: Server-verified movie completion
            // Do not trust client completed flag alone; verify stored watch-progress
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
                            duration - currentTime <= 30 &&
                            currentTime <= duration + 30
                        ) {
                            isVerifiedCompleted = true;
                        }
                    }
                } catch (readErr) {
                    console.error(
                        "Failed to read user watch-progress for movie verification:",
                        readErr
                    );
                }
            }

            targetStatus = isVerifiedCompleted ? "COMPLETED" : "CURRENT";
        } else {
            // TV series: conservative approach — keep status as CURRENT
            // Do not mark COMPLETED solely because episode equals total episodes
            targetStatus = "CURRENT";
        }

        // Monotonic progress protection: never reduce existing progress
        // For verified movie completion, resuming paused/dropped titles, or transitioning PLANNING to CURRENT,
        // allow updating status when progress equals targetProgress
        const isLegitimateMovieCompletion =
            isMovie && targetStatus === "COMPLETED";

        const isResumingPausedDropped =
            (mediaList?.status === "PAUSED" || mediaList?.status === "DROPPED") &&
            resumePausedDropped;

        const isPlanningToCurrent =
            mediaList?.status === "PLANNING";

        const allowEqualProgressTransition =
            isLegitimateMovieCompletion || isResumingPausedDropped || isPlanningToCurrent;

        // Movies have 1 total episode: target progress is 0 while watching, and 1 once verified completed
        const targetProgress =
            isMovie ? (targetStatus === "COMPLETED" ? 1 : 0) : episode;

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
                    error: "ANILIST_TOKEN_EXPIRED",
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
                    error: "MUTATION_FAILED",
                    message: "Failed to update AniList media list entry.",
                },
                { status: 502 }
            );
        }

        const mutationData = await mutationResponse.json();
        const savedEntry = mutationData?.data?.SaveMediaListEntry;

        if (!savedEntry) {
            return NextResponse.json(
                {
                    error: "MUTATION_EMPTY",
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
                error: "INTERNAL_ERROR",
                message: "An internal error occurred while syncing progress to AniList.",
            },
            { status: 500 }
        );
    }
}
