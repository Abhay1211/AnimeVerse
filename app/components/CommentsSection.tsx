"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    AlertCircle,
    Check,
    Loader2,
    MessageSquare,
    Send,
    Trash2,
    User as UserIcon,
} from "lucide-react";

import ConfirmModal from "./ConfirmModal";
import {
    addComment,
    deleteComment,
    formatCommentTimestamp,
    subscribeToComments,
    type CommentItem,
} from "../lib/comments";
import { useAuthUser } from "../lib/useAuthUser";
import { watchMutedLabel, watchSectionHeading } from "./watchUi";

export interface CommentsSectionProps {
    animeId: string;
    episode: number;
    isMovie: boolean;
}

const MAX_COMMENT_LENGTH = 1000;

export default function CommentsSection({
    animeId,
    episode,
    isMovie,
}: CommentsSectionProps) {
    const pathname = usePathname();
    const { user, loading: authLoading } = useAuthUser();

    const currentScope = `${animeId}:${episode}:${isMovie}`;
    const [prevScope, setPrevScope] = useState<string>(currentScope);

    const [comments, setComments] = useState<CommentItem[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [streamError, setStreamError] = useState<string | null>(null);

    if (prevScope !== currentScope) {
        setPrevScope(currentScope);
        setIsLoading(true);
        setStreamError(null);
    }

    // Form states
    const [commentText, setCommentText] = useState<string>("");
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [submitSuccess, setSubmitSuccess] = useState<boolean>(false);

    // Deletion modal state
    const [commentToDelete, setCommentToDelete] = useState<CommentItem | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const formId = useId();
    const containerRef = useRef<HTMLElement>(null);
    const [hasEnteredViewport, setHasEnteredViewport] = useState(false);

    // Defer real-time Firestore subscription until near the viewport (~400px margin)
    useEffect(() => {
        if (hasEnteredViewport) return;

        if (typeof IntersectionObserver === "undefined") {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setHasEnteredViewport(true);
            return;
        }

        const node = containerRef.current;
        if (!node) return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setHasEnteredViewport(true);
                    observer.disconnect();
                }
            },
            { rootMargin: "400px" }
        );

        observer.observe(node);
        return () => observer.disconnect();
    }, [hasEnteredViewport]);

    // Subscribe to comments in real time once near the viewport
    useEffect(() => {
        if (!hasEnteredViewport) return;

        const unsubscribe = subscribeToComments(
            animeId,
            episode,
            isMovie,
            (items) => {
                setComments(items);
                setIsLoading(false);
            },
            (err) => {
                console.error("Comments stream error:", err);
                setStreamError("Failed to load comments. Please refresh the page.");
                setIsLoading(false);
            }
        );

        return () => {
            unsubscribe();
        };
    }, [hasEnteredViewport, animeId, episode, isMovie]);

    // Handle Comment Submission
    const handleSubmit = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();

        const trimmed = commentText.trim();
        if (!trimmed || isSubmitting) return;

        if (trimmed.length > MAX_COMMENT_LENGTH) {
            setSubmitError(`Comments cannot exceed ${MAX_COMMENT_LENGTH} characters.`);
            return;
        }

        if (!user) {
            setSubmitError("You must be signed in to post a comment.");
            return;
        }

        setIsSubmitting(true);
        setSubmitError(null);

        try {
            await addComment({
                animeId,
                episode,
                isMovie,
                text: trimmed,
            });

            setCommentText("");
            setSubmitSuccess(true);
            setTimeout(() => {
                setSubmitSuccess(false);
            }, 3000);
        } catch (err) {
            console.error("Submit comment error:", err);
            setSubmitError(
                err instanceof Error ? err.message : "Failed to post comment. Please try again."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    // Handle Deletion Confirmation
    const handleDeleteConfirm = useCallback(async () => {
        if (!commentToDelete) return;

        setDeleteError(null);
        try {
            await deleteComment(
                animeId,
                episode,
                isMovie,
                commentToDelete.id
            );
            setCommentToDelete(null);
        } catch (err) {
            console.error("Delete comment error:", err);
            const msg =
                err instanceof Error
                    ? err.message
                    : "Failed to delete comment. Please try again.";
            setDeleteError(msg);
            throw new Error(msg);
        }
    }, [animeId, episode, isMovie, commentToDelete]);

    const remainingChars = MAX_COMMENT_LENGTH - commentText.length;
    const canSubmit = commentText.trim().length > 0 && remainingChars >= 0 && !isSubmitting;

    return (
        <section
            ref={containerRef}
            className="mt-8 border-t border-white/10 pt-6"
            aria-label="Discussion and comments"
        >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className={`flex items-center gap-2 ${watchSectionHeading}`}>
                    <MessageSquare size={16} className="text-white/70" aria-hidden="true" />
                    <span>Comments</span>
                    <span className="rounded-full border border-white/12 bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] font-medium text-white/60">
                        {isLoading ? "…" : comments.length}
                    </span>
                </h3>

                <span className={watchMutedLabel}>
                    {isMovie ? "Movie Discussion" : `Episode ${episode} Discussion`}
                </span>
            </div>

            {/* Error banner from subscription */}
            {streamError && (
                <div
                    className="mt-4 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 font-mono text-xs text-rose-300"
                    role="alert"
                >
                    <AlertCircle size={15} className="shrink-0 text-rose-400" />
                    <span>{streamError}</span>
                </div>
            )}

            {/* Global Delete Error (if modal closed or failed) */}
            {deleteError && (
                <div
                    className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 font-mono text-xs text-rose-300"
                    role="alert"
                >
                    <div className="flex items-center gap-2">
                        <AlertCircle size={15} className="shrink-0 text-rose-400" />
                        <span>{deleteError}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setDeleteError(null)}
                        className="text-white/60 hover:text-white"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {/* Comment Form or Sign-in Prompt */}
            <div className="mt-4">
                {authLoading ? (
                    <div className="h-28 w-full animate-pulse rounded-xl border border-white/10 bg-white/[0.02]" />
                ) : user ? (
                    <form
                        onSubmit={handleSubmit}
                        className="rounded-xl border border-[#2e2720] bg-[#171411] p-3.5 transition focus-within:border-[#c29b68]/60 sm:p-4"
                    >
                        {/* Current User Identity */}
                        <div className="mb-2.5 flex items-center gap-2.5">
                            <div className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#2e2720] bg-[#1e1a16]">
                                {user.photoURL ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={user.photoURL}
                                        alt=""
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <span className="font-mono text-[10px] font-semibold text-[#c29b68]">
                                        {(user.displayName || user.email || "U")
                                            .charAt(0)
                                            .toUpperCase()}
                                    </span>
                                )}
                            </div>
                            <span className="truncate text-xs font-semibold text-[#f5f0e8]">
                                {user.displayName || user.email?.split("@")[0] || "Anime Fan"}
                            </span>
                        </div>

                        {/* Textarea */}
                        <div className="relative">
                            <textarea
                                id={formId}
                                value={commentText}
                                onChange={(e) => setCommentText(e.target.value)}
                                onKeyDown={(e) => {
                                    // Prevent Space / Arrow keys from triggering video shortcuts
                                    e.stopPropagation();
                                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                                        e.preventDefault();
                                        if (canSubmit) handleSubmit();
                                    }
                                }}
                                maxLength={MAX_COMMENT_LENGTH}
                                rows={3}
                                disabled={isSubmitting}
                                placeholder={
                                    isMovie
                                        ? "Share your thoughts about this movie…"
                                        : `Leave a comment on episode ${episode}…`
                                }
                                aria-label="Write a comment"
                                className="w-full resize-y rounded-lg border border-[#2e2720] bg-[#0f0d0b] p-3 font-sans text-xs sm:text-sm text-[#f5f0e8] placeholder:text-[#6e665b] focus:border-[#c29b68] focus:outline-none focus:ring-1 focus:ring-[#c29b68]/40 disabled:opacity-50"
                            />
                        </div>

                        {/* Error Message */}
                        {submitError && (
                            <div
                                className="mt-2 flex items-center gap-1.5 font-mono text-xs text-rose-400"
                                role="alert"
                            >
                                <AlertCircle size={14} className="shrink-0" />
                                <span>{submitError}</span>
                            </div>
                        )}

                        {/* Success Notice */}
                        {submitSuccess && (
                            <div className="mt-2 flex items-center gap-1.5 font-mono text-xs text-emerald-400">
                                <Check size={14} className="shrink-0" />
                                <span>Comment posted successfully!</span>
                            </div>
                        )}

                        {/* Bottom Actions */}
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex items-center gap-3 font-mono text-[11px]">
                                <span
                                    className={
                                        remainingChars < 0
                                            ? "font-semibold text-rose-400"
                                            : remainingChars < 100
                                            ? "text-amber-400"
                                            : "text-[#6e665b]"
                                    }
                                >
                                    {commentText.length} / {MAX_COMMENT_LENGTH}
                                </span>
                                <span className="hidden text-[#6e665b] sm:inline">
                                    • Ctrl+Enter to post
                                </span>
                            </div>

                            <button
                                type="submit"
                                disabled={!canSubmit}
                                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#2e2720] bg-[#1e1a16] px-3.5 py-1.5 font-mono text-xs font-semibold text-[#c29b68] transition hover:border-[#c29b68] hover:bg-[#2e2720] hover:text-[#f5f0e8] disabled:cursor-not-allowed disabled:border-[#2e2720] disabled:bg-[#171411] disabled:text-[#6e665b]"
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2
                                            size={13}
                                            className="animate-spin text-[#c29b68]"
                                        />
                                        <span>Posting…</span>
                                    </>
                                ) : (
                                    <>
                                        <Send size={13} />
                                        <span>Post Comment</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                ) : (
                    /* Logged-out state */
                    <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-[#2e2720] bg-[#171411] p-4 sm:flex-row sm:items-center">
                        <div>
                            <p className="text-xs font-semibold text-[#f5f0e8]">
                                Join the episode discussion
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#6e665b]">
                                Sign in to share your thoughts, theories, and reactions with the community.
                            </p>
                        </div>
                        <Link
                            href={`/auth?redirect=${encodeURIComponent(pathname)}`}
                            className="flex shrink-0 items-center gap-1.5 rounded-lg border border-[#2e2720] bg-[#1e1a16] px-3.5 py-1.5 text-xs font-medium text-[#c29b68] transition hover:border-[#c29b68] hover:bg-[#2e2720] hover:text-[#f5f0e8]"
                        >
                            <UserIcon size={13} />
                            <span>Sign in</span>
                        </Link>
                    </div>
                )}
            </div>

            {/* Comments List */}
            <div className="mt-6 space-y-3">
                {isLoading ? (
                    // Loading skeletons
                    <div className="space-y-3" role="status" aria-label="Loading comments">
                        <span className="sr-only">Loading comments...</span>
                        {[1, 2, 3].map((n) => (
                            <div
                                key={n}
                                className="animate-pulse rounded-xl border border-[#2e2720] bg-[#171411] p-4"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="h-8 w-8 rounded-full bg-[#1e1a16] border border-[#2e2720]" />
                                    <div className="space-y-1.5">
                                        <div className="h-3 w-28 rounded bg-[#2e2720]" />
                                        <div className="h-2.5 w-16 rounded bg-[#25201b]" />
                                    </div>
                                </div>
                                <div className="mt-3 space-y-1.5">
                                    <div className="h-3 w-3/4 rounded bg-[#25201b]" />
                                    <div className="h-3 w-1/2 rounded bg-[#25201b]" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : comments.length === 0 ? (
                    // Empty state
                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 py-10 text-center">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.02] text-white/30">
                            <MessageSquare size={18} />
                        </div>
                        <p className="mt-3 text-xs font-semibold text-white/70">
                            No comments yet
                        </p>
                        <p className="mt-1 text-[11px] text-white/40">
                            Be the first to share your thoughts on this{" "}
                            {isMovie ? "movie" : "episode"}!
                        </p>
                    </div>
                ) : (
                    // Comments list
                    comments.map((comment) => {
                        const isAuthor = Boolean(user && user.uid === comment.userId);

                        return (
                            <article
                                key={comment.id}
                                className="group rounded-xl border border-[#2e2720] bg-[#171411] p-4 transition hover:border-[#6e665b]"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    {/* Author & Avatar */}
                                    <div className="flex items-center gap-2.5">
                                        <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#2e2720] bg-[#1e1a16]">
                                            {comment.userAvatar ? (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img
                                                    src={comment.userAvatar}
                                                    alt=""
                                                    className="h-full w-full object-cover"
                                                    onError={(e) => {
                                                        // Hide failed image and display initials container
                                                        e.currentTarget.style.display = "none";
                                                    }}
                                                />
                                            ) : (
                                                <span className="font-mono text-xs font-semibold text-[#c29b68]">
                                                    {(comment.username || "A")
                                                        .charAt(0)
                                                        .toUpperCase()}
                                                </span>
                                            )}
                                        </div>

                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="truncate text-xs font-semibold text-[#f5f0e8]">
                                                    {comment.username}
                                                </span>
                                                {isAuthor && (
                                                    <span className="rounded border border-[#2e2720] bg-[#1e1a16] px-1.5 py-0.2 font-mono text-[9px] font-medium tracking-wide text-[#c29b68]">
                                                        YOU
                                                    </span>
                                                )}
                                            </div>
                                            <time
                                                className="block font-mono text-[10px] text-[#6e665b]"
                                                dateTime={
                                                    comment.createdAt
                                                        ? comment.createdAt
                                                              .toDate()
                                                              .toISOString()
                                                        : undefined
                                                }
                                            >
                                                {formatCommentTimestamp(comment.createdAt)}
                                            </time>
                                        </div>
                                    </div>

                                    {/* Delete Action (only visible to comment author) */}
                                    {isAuthor && (
                                        <button
                                            type="button"
                                            onClick={() => setCommentToDelete(comment)}
                                            title="Delete your comment"
                                            aria-label="Delete comment"
                                            className="cursor-pointer rounded p-1 text-white/30 transition hover:bg-rose-500/10 hover:text-rose-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-rose-400"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    )}
                                </div>

                                {/* Comment Text */}
                                <div className="mt-3 pl-10.5 font-sans text-xs leading-relaxed text-white/80 sm:text-[13px] whitespace-pre-wrap break-words">
                                    {comment.text}
                                </div>
                            </article>
                        );
                    })
                )}
            </div>

            {/* Confirm Modal for Comment Deletion */}
            <ConfirmModal
                open={Boolean(commentToDelete)}
                title="Delete Comment"
                description="Are you sure you want to delete this comment? This action cannot be undone."
                confirmLabel="Delete"
                busyLabel="Deleting…"
                tone="danger"
                onConfirm={handleDeleteConfirm}
                onClose={() => setCommentToDelete(null)}
            />
        </section>
    );
}
