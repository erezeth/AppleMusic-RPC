import { invoke } from "@tauri-apps/api/core";
import { ProgressBar } from "../components/ProgressBar";
import { StatusRow } from "../components/StatusRow";
import { elapsedMs, TrackCard } from "../components/TrackCard";
import { Toggle } from "../components/Toggle";
import { discordLabel, mediaLabel, type Config, type Snapshot } from "../types";

interface DashboardProps {
  snapshot: Snapshot;
  now: number;
  updateConfig: (config: Config) => void;
  onOpenSettings: () => void;
}

export function Dashboard({ snapshot, now, updateConfig, onOpenSettings }: DashboardProps) {
  const { config, track, media, discord } = snapshot;

  const discordTone =
    discord === "connected" ? "ok" : discord === "disabled" || discord === "not_configured" ? "off" : "warn";
  const mediaTone = media === "playing" ? "ok" : media === "paused" || media === "idle" ? "warn" : "off";

  return (
    <div className="flex flex-col gap-7 pb-2">
      {snapshot.config_warning && (
        <p className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {snapshot.config_warning}
        </p>
      )}

      <section
        aria-label="Connection status"
        className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-edge pb-5"
      >
        <StatusRow label="Apple Music" value={mediaLabel(media, track !== null)} tone={mediaTone} />
        <span className="hidden h-3 w-px bg-edge sm:block" aria-hidden="true" />
        <StatusRow label="Discord" value={discordLabel(discord)} tone={discordTone} />
      </section>

      <section aria-labelledby="now-playing">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id="now-playing" className="text-sm font-medium text-ink">
            Now playing
          </h2>
          {track && (
            <span className="flex items-center gap-1.5 text-xs text-muted">
              <span
                className={`h-1.5 w-1.5 rounded-full ${track.playing ? "bg-accent" : "bg-white/30"}`}
                aria-hidden="true"
              />
              {track.playing ? "Playing" : "Paused"}
            </span>
          )}
        </div>

        {track ? (
          <div className="space-y-5">
            <TrackCard track={track} showArt={config.show_album_art} />
            {config.show_progress && (
              <ProgressBar
                positionMs={elapsedMs(track, now)}
                durationMs={track.duration_ms ?? 0}
                playing={track.playing}
              />
            )}
          </div>
        ) : (
          <p className="flex min-h-36 items-center justify-center rounded-xl border border-dashed border-edge px-6 text-center text-sm text-muted">
            Start a track in Apple Music.
          </p>
        )}
      </section>

      <section className="rounded-xl border border-edge bg-panel/60 px-5">
        <Toggle
          label="Rich Presence"
          hint={
            config.rich_presence_enabled
              ? "Your listening activity is visible on Discord."
              : "Nothing is being sent to Discord."
          }
          checked={config.rich_presence_enabled}
          onChange={(value) => updateConfig({ ...config, rich_presence_enabled: value })}
        />
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex h-11 items-center rounded-lg border border-edge px-4 text-sm font-medium text-ink transition-colors hover:border-white/20 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Open settings
        </button>
        <button
          type="button"
          onClick={() => invoke("hide_to_tray")}
          className="inline-flex h-11 items-center px-2 text-sm text-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Minimize to tray
        </button>
      </div>
    </div>
  );
}
