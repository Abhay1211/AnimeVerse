"use client";

import { Heart, Trash2 } from "lucide-react";

import { LIBRARY_STATUSES, type LibraryStatus } from "../lib/saved";
import { STATUS_LABELS, type LibraryEntry } from "../lib/library";
import AnimeCard from "./AnimeCard";

type LibraryCardProps = {
    entry: LibraryEntry;
    pending: boolean;
    onStatusChange: (entry: LibraryEntry, status: LibraryStatus) => void;
    onRemove?: (entry: LibraryEntry) => void;
};

/**
 * A Library grid item: the shared <AnimeCard> poster plus the Library-only
 * overlays — a favourite marker, a watch-progress bar and the shelf selector.
 * The selector and remove button stop click propagation so changing status
 * or removing never opens the card.
 */
export default function LibraryCard({
    entry,
    pending,
    onStatusChange,
    onRemove,
}: LibraryCardProps) {
    return (
        <div className="library-card">
            <AnimeCard
                id={entry.animeId}
                title={entry.title}
                image={entry.poster}
            />

            {entry.isFavorite && (
                <span className="library-card-fav" title="In your Favorites">
                    <Heart size={13} fill="currentColor" aria-hidden="true" />
                </span>
            )}

            {entry.progressPercent !== null && (
                <span
                    className="library-card-progress"
                    aria-hidden="true"
                    title={
                        entry.episode
                            ? `Episode ${entry.episode} · ${entry.progressPercent}%`
                            : `${entry.progressPercent}%`
                    }
                >
                    <span style={{ width: `${entry.progressPercent}%` }} />
                </span>
            )}

            <div className="library-card-status flex items-center gap-1.5">
                <select
                    aria-label={`Shelf for ${entry.title}`}
                    value={entry.status}
                    disabled={pending}
                    onClick={(event) => event.stopPropagation()}
                    onChange={(event) => {
                        const val = event.target.value;
                        if (val === "__remove__") {
                            onRemove?.(entry);
                        } else {
                            onStatusChange(
                                entry,
                                val as LibraryStatus
                            );
                        }
                    }}
                >
                    {LIBRARY_STATUSES.map((status) => (
                        <option key={status} value={status}>
                            {STATUS_LABELS[status]}
                        </option>
                    ))}
                    {onRemove && (
                        <option value="__remove__">
                            ✕ Remove from list
                        </option>
                    )}
                </select>

                {onRemove && (
                    <button
                        type="button"
                        aria-label={`Remove ${entry.title} from list`}
                        title="Remove from list"
                        disabled={pending}
                        onClick={(event) => {
                            event.stopPropagation();
                            event.preventDefault();
                            onRemove(entry);
                        }}
                        className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-md border border-[#2e2720] bg-[#171411]/90 text-[#a89f91] transition hover:border-rose-500/50 hover:bg-rose-950/40 hover:text-rose-400 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                        <Trash2 size={12} aria-hidden="true" />
                    </button>
                )}
            </div>
        </div>
    );
}
