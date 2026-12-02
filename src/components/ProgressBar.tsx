import { formatTime } from "../types";

interface ProgressBarProps {
  positionMs: number;
  durationMs: number;
  playing: boolean;
}

export function ProgressBar({ positionMs, durationMs, playing }: ProgressBarProps) {
  const ratio =
    durationMs > 0 ? Math.min(1, Math.max(0, positionMs / durationMs)) : 0;

  return (
    <div className="w-full">
      <div
        className="h-1 w-full overflow-hidden rounded-full bg-white/10"
        role="progressbar"
        aria-label="Playback progress"
        aria-valuemin={0}
        aria-valuemax={durationMs}
        aria-valuenow={Math.min(positionMs, durationMs)}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-500 ease-linear ${
            playing ? "bg-accent" : "bg-white/30"
          }`}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
      <div className="mt-2 flex justify-between text-[11px] tabular-nums text-muted">
        <span>{formatTime(positionMs)}</span>
        <span>{durationMs > 0 ? formatTime(durationMs) : "--:--"}</span>
      </div>
    </div>
  );
}
