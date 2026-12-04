import { useState } from "react";
import { SignalMotif } from "./Icons";

interface EventTrace {
  id: number;
  kind: "MediaPropertiesChanged" | "TimelinePropertiesChanged" | "PlaybackInfoChanged";
  detail: string;
  ipcAction: string;
}

const INITIAL_TRACES: EventTrace[] = [
  {
    id: 1,
    kind: "MediaPropertiesChanged",
    detail: "AppleInc.AppleMusicWin emitted new title + artist",
    ipcAction: "Queued for 3s coalescing tick -> 1 Discord IPC write",
  },
];

export function ArchitectureSection() {
  const [traces, setTraces] = useState<EventTrace[]>(INITIAL_TRACES);
  const [skipBurstCount, setSkipBurstCount] = useState(1);

  const fireEvent = (
    kind: EventTrace["kind"],
    detail: string,
    ipcAction: string,
    incrementBurst = false
  ) => {
    setTraces((prev) => [
      { id: Date.now() + Math.random(), kind, detail, ipcAction },
      ...prev.slice(0, 3),
    ]);
    if (incrementBurst) {
      setSkipBurstCount((c) => c + 1);
    }
  };

  return (
    <section
      id="architecture"
      aria-labelledby="architecture-heading"
      className="py-16 sm:py-20 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Left Sticky Editorial Column + Interactive Signal Trace */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 lg:self-start">
            <SignalMotif className="h-6 w-32 text-[var(--ink-primary)]" />
            <h2 id="architecture-heading" className="heading-section mt-4 text-[var(--ink-primary)]">
              Quiet when nothing changes. Instant when you hit play.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[var(--ink-secondary)]">
              Typical Discord music bridges wake up on a timer every second to scrape window titles
              or poll OS APIs. Kyo Presence subscribes directly to Windows System Media Transport
              Controls and stays dormant between state transitions.
            </p>

            {/* Interactive SMTC Event Firing Box */}
            <div className="mt-7 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-[var(--ink-primary)]">
                  Trigger an OS Media Event
                </p>
                <span className="font-mono-tech text-xs text-[var(--ink-muted)]">
                  {skipBurstCount} IPC write{skipBurstCount === 1 ? "" : "s"} total
                </span>
              </div>

              <div className="mt-3.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    fireEvent(
                      "MediaPropertiesChanged",
                      "3 rapid track skips within 3s window",
                      "Collapsed into 1 Discord IPC payload",
                      true
                    )
                  }
                  className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)]"
                >
                  Simulate 3 Rapid Skips
                </button>
                <button
                  type="button"
                  onClick={() =>
                    fireEvent(
                      "TimelinePropertiesChanged",
                      "Position jumped > 2,000ms (seek or loop reset)",
                      "Updated start/end timestamps once",
                      true
                    )
                  }
                  className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)]"
                >
                  Simulate Seek (+30s)
                </button>
              </div>

              <ul
                aria-label="Recent simulated SMTC events"
                aria-live="polite"
                className="mt-4 space-y-2.5"
              >
                {traces.map((trace) => (
                  <li
                    key={trace.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5"
                  >
                    <p className="font-mono-tech text-xs font-medium text-[var(--accent)]">
                      {trace.kind}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--ink-primary)]">{trace.detail}</p>
                    <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{trace.ipcAction}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right Varied Hierarchy Column (Featured wide anatomy + structured technical ledger) */}
          <div className="space-y-8 lg:col-span-7">
            {/* Primary Flagship Specification */}
            <article className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-panel)] p-6 sm:p-8">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-xl font-bold text-[var(--ink-primary)] sm:text-2xl">
                  1. Filtered Windows SMTC Subscriptions
                </h3>
                <code className="font-mono-tech text-xs text-[var(--ink-muted)]">
                  src-tauri/src/media/smtc.rs
                </code>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
                Instead of scanning open processes or capturing browser tabs, Kyo Presence registers
                native WinRT listeners and accepts only sessions whose Application User Model ID
                begins with <code className="font-mono-tech text-[var(--ink-primary)]">AppleInc.AppleMusicWin</code>.
              </p>
              <dl className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                  <dt className="font-mono-tech text-xs font-medium text-[var(--ink-primary)]">
                    SessionsChanged
                  </dt>
                  <dd className="mt-1 text-xs text-[var(--ink-muted)]">
                    Detects the Microsoft Store Apple Music app opening or closing.
                  </dd>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                  <dt className="font-mono-tech text-xs font-medium text-[var(--ink-primary)]">
                    MediaPropertiesChanged
                  </dt>
                  <dd className="mt-1 text-xs text-[var(--ink-muted)]">
                    Reads title, artist, album, and in-memory cover bytes on track switch.
                  </dd>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                  <dt className="font-mono-tech text-xs font-medium text-[var(--ink-primary)]">
                    PlaybackInfoChanged
                  </dt>
                  <dd className="mt-1 text-xs text-[var(--ink-muted)]">
                    Tracks play/pause transitions and applies your clear-delay rule.
                  </dd>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                  <dt className="font-mono-tech text-xs font-medium text-[var(--ink-primary)]">
                    TimelinePropertiesChanged
                  </dt>
                  <dd className="mt-1 text-xs text-[var(--ink-muted)]">
                    Catches seeks, single-track loop resets, and dropped end-of-track durations.
                  </dd>
                </div>
              </dl>
            </article>

            {/* Secondary Specifications as an Editorial Technical Ledger (not identical cards) */}
            <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-6 sm:px-8">
              <article className="py-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-lg font-bold text-[var(--ink-primary)]">
                    2. Timestamp-Animated Discord Progress
                  </h3>
                  <code className="font-mono-tech text-xs text-[var(--ink-muted)]">
                    discord/mod.rs
                  </code>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Kyo Presence computes exact <code className="font-mono-tech">start_ms</code> and{" "}
                  <code className="font-mono-tech">end_ms</code> boundaries once when a song begins
                  or seeks. Discord animates the progress bar locally on its own render loop,
                  requiring zero per-second IPC traffic. When Apple Music drops timeline metadata
                  near the end of a track, <code className="font-mono-tech">keep_duration</code>{" "}
                  preserves the known track length so the bar never flickers out early.
                </p>
              </article>

              <article className="py-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-lg font-bold text-[var(--ink-primary)]">
                    3. 3-Second Coalescing & Generation Debounce
                  </h3>
                  <code className="font-mono-tech text-xs text-[var(--ink-muted)]">app.rs</code>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Skipping through five songs in two seconds will not hit Discord rate limits.
                  Presence synchronization runs on a fixed 3-second tick that compares the desired{" "}
                  <code className="font-mono-tech">Activity</code> struct field-by-field, while an
                  atomic generation counter cancels pending pause clears (<code className="font-mono-tech">clear_delay_ms</code>) the moment a new song starts.
                </p>
              </article>

              <article className="py-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-lg font-bold text-[var(--ink-primary)]">
                    4. Named-Pipe Backoff & Corrupt-Config Quarantine
                  </h3>
                  <code className="font-mono-tech text-xs text-[var(--ink-muted)]">
                    discord/ipc.rs · config.rs
                  </code>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  If Discord is closed or restarts for an update, the IPC worker reconnects over{" "}
                  <code className="font-mono-tech">\\.\pipe\discord-ipc-*</code> with exponential
                  backoff (5s, 10s, 20s, 30s). User settings write atomically to{" "}
                  <code className="font-mono-tech">%APPDATA%\KyoPresence\config.json</code>,
                  quarantining any malformed file instead of crashing or silently wiping preferences,
                  and a single-instance lock focuses the existing window on relaunch.
                </p>
              </article>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
