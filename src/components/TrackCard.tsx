import type { Track } from "../types";

interface TrackCardProps {
  track: Track;
  showArt: boolean;
}

export function elapsedMs(track: Track, now: number): number {
  const extra = track.playing ? Math.max(0, now - track.position_at) : 0;
  const elapsed = track.position_ms + extra;
  return track.duration_ms ? Math.min(elapsed, track.duration_ms) : elapsed;
}

export function TrackCard({ track, showArt }: TrackCardProps) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
      <div className="aspect-square h-40 w-40 shrink-0 overflow-hidden rounded-xl border border-edge bg-panel sm:h-44 sm:w-44">
        {showArt && track.art ? (
          <img
            key={track.id}
            src={track.art}
            alt=""
            width={176}
            height={176}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center" aria-hidden="true">
            <MusicNote className="h-8 w-8 text-white/15" />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-2xl font-semibold leading-tight tracking-tight text-ink" title={track.title}>
          {track.title}
        </p>
        <p className="mt-1.5 truncate text-sm text-ink/80" title={track.artist ?? undefined}>
          {track.artist ?? "Unknown artist"}
        </p>
        {track.album && (
          <p className="truncate text-sm text-muted" title={track.album}>
            {track.album}
          </p>
        )}
      </div>
    </div>
  );
}

export function MusicNote({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M9 18V6.5L19 4v11.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="6.5" cy="18" r="2.5" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="16.5" cy="15.5" r="2.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
