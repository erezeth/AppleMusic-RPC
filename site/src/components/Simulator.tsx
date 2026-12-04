import { useEffect, useId, useState } from "react";
import { KyoMark, PauseIcon, PlayIcon } from "./Icons";

type Scenario = "active" | "connecting" | "idle" | "error";

interface SamplePreset {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  initialSec: number;
  palette: [string, string, string];
}

// Clearly labeled studio preview presets so visitors can test SMTC -> Discord formatting
const PRESETS: SamplePreset[] = [
  {
    id: "transit",
    title: "Midnight Transit",
    artist: "Kyo Studio Ensemble",
    album: "Signal Tape Vol. 1",
    durationSec: 192,
    initialSec: 64,
    palette: ["#ff6178", "#881337", "#141824"],
  },
  {
    id: "glass",
    title: "rain on warm asphalt (2026 remaster)",
    artist: "Harbor & Static",
    album: "Late Ferries",
    durationSec: 238,
    initialSec: 112,
    palette: ["#fb7185", "#4c1d95", "#0f172a"],
  },
  {
    id: "radio",
    title: "Live Studio Broadcast · Tokyo",
    artist: "Apple Music 1 Stream",
    album: "Live Radio Session",
    durationSec: 0, // Demonstrates honest timeline omission when Apple Music reports no duration
    initialSec: 0,
    palette: ["#f43f5e", "#1e293b", "#090b0f"],
  },
];

interface SimConfig {
  richPresenceEnabled: boolean;
  showTrackTitle: boolean;
  showArtist: boolean;
  showAlbum: boolean;
  showProgress: boolean;
  showAlbumArt: boolean;
  clearOnPause: boolean;
}

function formatTime(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

// Mirrors src-tauri/src/media/mod.rs clean_metadata & truncate_chars
function normalizeField(input: string): string {
  return input.replace(/[\u2013\u2014]/g, "-").trim();
}

function truncateDiscord(input: string, max = 128): string {
  const chars = Array.from(input);
  return chars.length <= max ? input : chars.slice(0, max).join("");
}

function SleeveArtwork({
  palette,
  title,
}: {
  palette: [string, string, string];
  title: string;
}) {
  const gradId = useId();
  return (
    <svg
      viewBox="0 0 160 160"
      width="160"
      height="160"
      role="img"
      aria-label={`Sample album cover for ${title}`}
      className="h-full w-full object-cover"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette[0]} />
          <stop offset="55%" stopColor={palette[1]} />
          <stop offset="100%" stopColor={palette[2]} />
        </linearGradient>
      </defs>
      <rect width="160" height="160" fill={`url(#${gradId})`} />
      <circle cx="80" cy="80" r="46" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
      <circle cx="80" cy="80" r="14" fill="rgba(9,11,15,0.55)" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />
      <path
        d="M28 118 H56 L68 92 L82 130 L95 104 L106 118 H132"
        fill="none"
        stroke="#f4f4f5"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface SwitchRowProps {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

function SwitchRow({ label, hint, checked, onChange }: SwitchRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[var(--ink-primary)]">{label}</p>
        {hint && <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-muted)]">{hint}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex min-h-11 min-w-12 shrink-0 items-center justify-center rounded-lg px-1 transition-colors`}
      >
        <span
          aria-hidden="true"
          className={`flex h-6 w-11 items-center rounded-full border p-0.5 transition-colors ${
            checked
              ? "border-transparent bg-[var(--accent)]"
              : "border-[var(--border-strong)] bg-[var(--bg-canvas)]"
          }`}
        >
          <span
            className={`h-4 w-4 rounded-full transition-transform ${
              checked
                ? "translate-x-5 bg-[var(--accent-ink)]"
                : "translate-x-0.5 bg-[var(--ink-muted)]"
            }`}
          />
        </span>
      </button>
    </div>
  );
}

export function Simulator() {
  const [scenario, setScenario] = useState<Scenario>("active");
  const [presetId, setPresetId] = useState<string>(PRESETS[0].id);
  const [customMode, setCustomMode] = useState(false);

  const [title, setTitle] = useState(PRESETS[0].title);
  const [artist, setArtist] = useState(PRESETS[0].artist);
  const [album, setAlbum] = useState(PRESETS[0].album);
  const [durationSec, setDurationSec] = useState(PRESETS[0].durationSec);
  const [elapsedSec, setElapsedSec] = useState(PRESETS[0].initialSec);
  const [playing, setPlaying] = useState(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return false;
    }
    return true;
  });

  const [discordHeaderName, setDiscordHeaderName] = useState<"Apple Music" | "Kyo Presence">(
    "Apple Music"
  );

  const [config, setConfig] = useState<SimConfig>({
    richPresenceEnabled: true,
    showTrackTitle: true,
    showArtist: true,
    showAlbum: true,
    showProgress: true,
    showAlbumArt: true,
    clearOnPause: false,
  });

  const activePreset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];

  useEffect(() => {
    if (scenario !== "active" || !playing || durationSec <= 0) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => (prev + 1 >= durationSec ? 0 : prev + 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [scenario, playing, durationSec]);

  const selectPreset = (preset: SamplePreset) => {
    setPresetId(preset.id);
    setCustomMode(false);
    setTitle(preset.title);
    setArtist(preset.artist);
    setAlbum(preset.album);
    setDurationSec(preset.durationSec);
    setElapsedSec(preset.initialSec);
    setScenario("active");
  };

  // Exact port of build_activity() in src-tauri/src/discord/mod.rs
  const computeDiscordActivity = () => {
    if (scenario !== "active") return null;
    if (!config.richPresenceEnabled) return null;
    if (!playing && config.clearOnPause) return null;

    const details = config.showTrackTitle ? truncateDiscord(title.trim() || "Untitled track") : "";
    const metaParts: string[] = [];
    if (config.showAlbum && album.trim()) metaParts.push(normalizeField(album));
    if (config.showArtist && artist.trim()) metaParts.push(normalizeField(artist));
    const stateLine = truncateDiscord(metaParts.join(" - "));
    const hasTimestamps = playing && config.showProgress && durationSec > 0;

    return {
      details,
      stateLine,
      hasTimestamps,
      largeText: "Kyo Presence",
    };
  };

  const activity = computeDiscordActivity();
  const progressPct = durationSec > 0 ? Math.min(100, (elapsedSec / durationSec) * 100) : 0;

  return (
    <section
      id="simulator"
      aria-labelledby="simulator-heading"
      className="border-y border-[var(--border-subtle)] bg-[var(--bg-band)] py-16 sm:py-20 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section header + Scenario state switcher */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="font-mono-tech text-xs font-medium text-[var(--accent)]">
              Interactive Workbench · Mirrors src-tauri/src/discord/mod.rs
            </p>
            <h2 id="simulator-heading" className="heading-section mt-2 text-[var(--ink-primary)]">
              Test every state before installing.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[var(--ink-secondary)]">
              Toggle settings, scrub the timeline, edit track metadata, or simulate pipe states to
              inspect how the local Tauri dashboard and Discord Rich Presence respond together.
            </p>
          </div>

          {/* Explicit State Switcher covering Active, Loading, Empty, and Error states (R-27) */}
          <div
            role="group"
            aria-label="Simulate application state"
            className="flex flex-wrap gap-2"
          >
            {(
              [
                { id: "active", label: "Playing (Live)" },
                { id: "connecting", label: "Connecting" },
                { id: "idle", label: "Idle (Empty)" },
                { id: "error", label: "Pipe Offline" },
              ] as { id: Scenario; label: string }[]
            ).map((item) => {
              const selected = scenario === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setScenario(item.id)}
                  className={`inline-flex min-h-11 items-center rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                    selected
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Preset bar + Custom Track Editor toggle */}
        <div className="mt-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 sm:p-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-semibold text-[var(--ink-muted)]">
                Sample sessions:
              </span>
              {PRESETS.map((preset) => {
                const isSelected = !customMode && presetId === preset.id && scenario === "active";
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => selectPreset(preset)}
                    className={`inline-flex min-h-11 items-center rounded-lg border px-3 text-xs font-medium transition-colors sm:text-sm ${
                      isSelected
                        ? "border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]"
                        : "border-[var(--border-subtle)] bg-transparent text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    {preset.title}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-expanded={customMode}
              onClick={() => {
                setCustomMode((prev) => !prev);
                setScenario("active");
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)] sm:text-sm"
            >
              {customMode ? "Hide Custom Metadata" : "Type Your Own Track"}
            </button>
          </div>

          {customMode && (
            <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="sim-track-title"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Track title
                </label>
                <input
                  id="sim-track-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter a song title"
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                />
              </div>
              <div>
                <label
                  htmlFor="sim-track-artist"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Artist name
                </label>
                <input
                  id="sim-track-artist"
                  type="text"
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                  placeholder="Enter an artist name"
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                />
              </div>
              <div>
                <label
                  htmlFor="sim-track-album"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Album title
                </label>
                <input
                  id="sim-track-album"
                  type="text"
                  value={album}
                  onChange={(e) => setAlbum(e.target.value)}
                  placeholder="Enter an album title"
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Main 3-zone Workbench: Kyo Desktop Window + Discord RPC Preview + Live Config Controls */}
        <div
          className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12"
          style={{ boxShadow: "var(--stage-shadow)" }}
        >
          {/* Zone 1: Kyo Presence Desktop App Window (Native dark Tauri surface) */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#262c3a] bg-[#090b0f] p-5 text-[#f4f4f5] sm:p-6 lg:col-span-5">
            <div>
              {/* Window Titlebar */}
              <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                <div className="flex items-center gap-2.5">
                  <KyoMark className="h-6 w-6" />
                  <div>
                    <p className="text-sm font-semibold leading-none text-[#f4f4f5]">Kyo Presence</p>
                    <p className="mt-1 text-xs text-[#9da4b3]">Local Tauri 2 window</p>
                  </div>
                </div>
                <span className="font-mono-tech rounded-md border border-white/10 bg-[#121721] px-2 py-1 text-[11px] text-[#cacdd6]">
                  Dashboard
                </span>
              </div>

              {/* Connection Status Row matching src/pages/Dashboard.tsx */}
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/10 pb-4 text-xs">
                <span className="inline-flex items-center gap-2 text-[#cacdd6]">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${
                      scenario === "active" && playing
                        ? "bg-[#34d399]"
                        : scenario === "idle" || (scenario === "active" && !playing)
                        ? "bg-[#fbbf24]"
                        : "bg-[#9da4b3]"
                    }`}
                  />
                  <span>
                    Apple Music:{" "}
                    <strong className="font-semibold text-[#f4f4f5]">
                      {scenario === "idle"
                        ? "Running · idle"
                        : scenario === "active"
                        ? playing
                          ? "Playing"
                          : "Paused"
                        : "Playing"}
                    </strong>
                  </span>
                </span>

                <span className="inline-flex items-center gap-2 text-[#cacdd6]">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${
                      !config.richPresenceEnabled
                        ? "bg-[#9da4b3]"
                        : scenario === "active" || scenario === "idle"
                        ? "bg-[#34d399]"
                        : scenario === "connecting"
                        ? "bg-[#fbbf24]"
                        : "bg-[#f87171]"
                    }`}
                  />
                  <span>
                    Discord:{" "}
                    <strong className="font-semibold text-[#f4f4f5]">
                      {!config.richPresenceEnabled
                        ? "Disabled"
                        : scenario === "connecting"
                        ? "Connecting..."
                        : scenario === "error"
                        ? "Pipe unavailable"
                        : "Connected"}
                    </strong>
                  </span>
                </span>
              </div>

              {/* State-dependent body (Active, Loading, Empty, Error) */}
              <div className="mt-5">
                {scenario === "connecting" && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-5"
                  >
                    <p className="text-sm font-semibold text-[#fde68a]">
                      Opening local Discord IPC pipe...
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#e5e7eb]">
                      Handshaking with <code className="font-mono-tech">\\.\pipe\discord-ipc-0</code>{" "}
                      using Client ID <code className="font-mono-tech">1577281476217675850</code>.
                      Track metadata stays queued in memory until Discord responds.
                    </p>
                    <button
                      type="button"
                      onClick={() => setScenario("active")}
                      className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-[#ff6178] px-4 text-xs font-semibold text-[#090b0f] transition-colors hover:bg-[#ff798d]"
                    >
                      Complete Handshake
                    </button>
                  </div>
                )}

                {scenario === "idle" && (
                  <div className="rounded-xl border border-dashed border-white/20 bg-[#11151d] p-6 text-center">
                    <p className="text-sm font-semibold text-[#f4f4f5]">
                      No track playing in Apple Music
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#9da4b3]">
                      Kyo Presence is subscribed to Windows SMTC events with zero CPU polling. Start
                      playback in the Microsoft Store Apple Music app to broadcast your session.
                    </p>
                    <button
                      type="button"
                      onClick={() => selectPreset(PRESETS[0])}
                      className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-[#ff6178] px-4 text-xs font-semibold text-[#090b0f] transition-colors hover:bg-[#ff798d]"
                    >
                      Play Sample Track
                    </button>
                  </div>
                )}

                {scenario === "error" && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-400/35 bg-rose-500/10 p-5"
                  >
                    <p className="text-sm font-semibold text-[#fecdd3]">
                      Discord desktop pipe not found
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#e5e7eb]">
                      Could not open <code className="font-mono-tech">\\.\pipe\discord-ipc-0..9</code>.
                      Launch the Discord desktop client on Windows; automatic reconnect backs off at
                      5s, 10s, 20s, and 30s intervals.
                    </p>
                    <button
                      type="button"
                      onClick={() => setScenario("connecting")}
                      className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-white/25 bg-[#181e2b] px-4 text-xs font-semibold text-[#f4f4f5] transition-colors hover:border-[#ff6178]"
                    >
                      Retry Pipe Connection Now
                    </button>
                  </div>
                )}

                {scenario === "active" && (
                  <div>
                    <div className="flex items-center gap-4">
                      {/* Ambient glow dose cap: strictly behind active sleeve inside simulator */}
                      <div
                        className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-[#121721]"
                        style={
                          config.showAlbumArt
                            ? { boxShadow: "0 0 28px -6px rgba(255, 97, 120, 0.35)" }
                            : undefined
                        }
                      >
                        {config.showAlbumArt ? (
                          <SleeveArtwork palette={activePreset.palette} title={title} />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center px-2 text-center text-[11px] text-[#9da4b3]">
                            Art hidden
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-lg font-bold text-[#f4f4f5]">
                          {title.trim() || "Untitled track"}
                        </p>
                        <p className="mt-0.5 truncate text-sm text-[#cacdd6]">
                          {artist.trim() || "Unknown artist"}
                        </p>
                        {album.trim() && (
                          <p className="truncate text-xs text-[#9da4b3]">{album.trim()}</p>
                        )}
                        <p className="mt-2 text-[11px] text-[#9da4b3]">
                          Cover stays in this local window only.
                        </p>
                      </div>
                    </div>

                    {/* Transport & Scrubber */}
                    <div className="mt-5 rounded-xl border border-white/10 bg-[#11151d] p-3.5">
                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setPlaying((prev) => !prev)}
                          aria-label={playing ? "Pause simulated track" : "Play simulated track"}
                          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#ff6178] px-3.5 text-xs font-bold text-[#090b0f] transition-colors hover:bg-[#ff798d]"
                        >
                          {playing ? <PauseIcon /> : <PlayIcon />}
                          <span>{playing ? "Pause" : "Resume"}</span>
                        </button>

                        {durationSec > 0 ? (
                          <div className="flex flex-1 flex-col gap-1.5">
                            <div className="flex justify-between font-mono-tech text-[11px] text-[#cacdd6]">
                              <span>{formatTime(elapsedSec)}</span>
                              <span>{formatTime(durationSec)}</span>
                            </div>
                            <label htmlFor="sim-timeline" className="sr-only">
                              Seek playback position
                            </label>
                            <input
                              id="sim-timeline"
                              type="range"
                              min={0}
                              max={durationSec}
                              value={elapsedSec}
                              onChange={(e) => setElapsedSec(Number(e.target.value))}
                              className="kyo-range w-full"
                            />
                          </div>
                        ) : (
                          <p className="flex-1 text-right text-xs text-[#9da4b3]">
                            Live stream · no SMTC duration reported
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <p className="mt-5 border-t border-white/10 pt-3 font-mono-tech text-[11px] text-[#9da4b3]">
              AUMID filter: AppleInc.AppleMusicWin*
            </p>
          </div>

          {/* Zone 2: Discord Rich Presence Activity Card */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#2a2d34] bg-[#111214] p-5 text-[#f2f3f5] sm:p-6 lg:col-span-4">
            <div>
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3.5">
                <div>
                  <p className="text-sm font-semibold text-[#f2f3f5]">Discord Activity Card</p>
                  <p className="mt-0.5 text-xs text-[#9ea4b0]">What friends see on your profile</p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setDiscordHeaderName((prev) =>
                      prev === "Apple Music" ? "Kyo Presence" : "Apple Music"
                    )
                  }
                  className="inline-flex min-h-11 items-center rounded-lg border border-white/15 bg-[#1e1f22] px-2.5 text-[11px] font-medium text-[#dbdee1] transition-colors hover:border-[#ff6178]"
                >
                  App name: {discordHeaderName}
                </button>
              </div>

              {activity ? (
                <div className="mt-5 rounded-xl border border-white/10 bg-[#1e1f22] p-4">
                  <p className="text-xs font-bold text-[#dbdee1]">
                    Listening to {discordHeaderName}
                  </p>

                  <div className="mt-3 flex items-start gap-3.5">
                    <a
                      href="https://github.com/erezeth/KyoPresence"
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Kyo Presence repository (Discord large asset link)"
                      title={activity.largeText}
                      className="block h-16 w-16 shrink-0 rounded-xl border border-white/10 bg-[#090b0f] p-1 transition-transform hover:scale-[1.03]"
                    >
                      <KyoMark className="h-full w-full" />
                    </a>

                    <div className="min-w-0 flex-1">
                      {activity.details ? (
                        <p className="truncate text-sm font-bold text-[#f2f3f5]">
                          {activity.details}
                        </p>
                      ) : (
                        <p className="text-xs italic text-[#9ea4b0]">Track title hidden</p>
                      )}

                      {activity.stateLine && (
                        <p className="mt-0.5 truncate text-xs text-[#dbdee1]">
                          {activity.stateLine}
                        </p>
                      )}

                      <p className="mt-0.5 truncate text-xs text-[#9ea4b0]">{activity.largeText}</p>
                    </div>
                  </div>

                  {activity.hasTimestamps ? (
                    <div className="mt-4">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#313338]">
                        <div
                          className="h-full rounded-full bg-[#ff6178] transition-[width] duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex justify-between font-mono-tech text-[11px] text-[#9ea4b0]">
                        <span>{formatTime(elapsedSec)}</span>
                        <span>{formatTime(durationSec)}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 text-[11px] text-[#9ea4b0]">
                      {durationSec === 0
                        ? "Timeline bar omitted: live radio reports no duration."
                        : !playing
                        ? "Paused: timestamps dropped so bar stops advancing."
                        : "Progress bar disabled in settings."}
                    </p>
                  )}

                  <a
                    href="https://github.com/erezeth/KyoPresence"
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 flex min-h-11 w-full items-center justify-center rounded-lg bg-[#313338] px-3 text-xs font-semibold text-[#f2f3f5] transition-colors hover:bg-[#3f4248]"
                  >
                    View Repository
                  </a>
                </div>
              ) : (
                <div className="mt-5 flex min-h-52 flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#18191c] px-5 py-8 text-center">
                  <p className="text-sm font-semibold text-[#f2f3f5]">No Rich Presence shown</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#9ea4b0]">
                    {!config.richPresenceEnabled
                      ? "Master Rich Presence switch is turned off."
                      : scenario === "active" && !playing && config.clearOnPause
                      ? "Music is paused and 'Clear presence when paused' is enabled."
                      : scenario === "idle"
                      ? "Waiting for an active Apple Music session."
                      : scenario === "connecting"
                      ? "Presence will appear as soon as the IPC handshake completes."
                      : "Discord pipe is unreachable; presence cleared locally."}
                  </p>
                </div>
              )}
            </div>

            <p className="mt-5 border-t border-white/10 pt-3 text-xs leading-relaxed text-[#9ea4b0]">
              Static app icon only: cover bytes are never uploaded to third-party image hosts.
            </p>
          </div>

          {/* Zone 3: Real Kyo Presence Settings Controls */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 sm:p-6 lg:col-span-3">
            <h3 className="text-base font-bold text-[var(--ink-primary)]">Presence Controls</h3>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Saved to <code className="font-mono-tech">%APPDATA%\KyoPresence\config.json</code> on
              Windows.
            </p>

            <div className="mt-4 divide-y divide-[var(--border-subtle)]">
              <SwitchRow
                label="Rich Presence"
                hint="Master switch for Discord updates."
                checked={config.richPresenceEnabled}
                onChange={(v) => setConfig({ ...config, richPresenceEnabled: v })}
              />
              <SwitchRow
                label="Show track title"
                checked={config.showTrackTitle}
                onChange={(v) => setConfig({ ...config, showTrackTitle: v })}
              />
              <SwitchRow
                label="Show artist"
                checked={config.showArtist}
                onChange={(v) => setConfig({ ...config, showArtist: v })}
              />
              <SwitchRow
                label="Show album"
                checked={config.showAlbum}
                onChange={(v) => setConfig({ ...config, showAlbum: v })}
              />
              <SwitchRow
                label="Show progress bar"
                hint="Sent once via start/end timestamps."
                checked={config.showProgress}
                onChange={(v) => setConfig({ ...config, showProgress: v })}
              />
              <SwitchRow
                label="Dashboard album art"
                hint="Toggles local window cover only."
                checked={config.showAlbumArt}
                onChange={(v) => setConfig({ ...config, showAlbumArt: v })}
              />
              <SwitchRow
                label="Clear when paused"
                checked={config.clearOnPause}
                onChange={(v) => setConfig({ ...config, clearOnPause: v })}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
