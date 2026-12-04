import { useRef, useState, type KeyboardEvent } from "react";
import { CheckIcon, CopyIcon, GitHubIcon, WindowsIcon } from "./Icons";

type SetupTab = "build" | "portal";

const BUILD_COMMANDS = `git clone https://github.com/erezeth/KyoPresence.git
cd KyoPresence
npm install
npm run tauri build`;

const DEV_COMMANDS = `npm install
npm run tauri dev`;

function CopyCodeBlock({ label, code }: { label: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-[#262c3a] bg-[#090b0f] text-[#f4f4f5]">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
        <span className="font-mono-tech text-xs text-[#9da4b3]">{label}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy ${label} commands`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-white/15 bg-[#121721] px-3 text-xs font-semibold text-[#f4f4f5] transition-colors hover:border-[#ff6178]"
        >
          {copied ? <CheckIcon className="h-3.5 w-3.5 text-[#34d399]" /> : <CopyIcon className="h-3.5 w-3.5" />}
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-4 text-xs leading-relaxed text-[#e5e7eb] sm:text-sm">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function SetupSection() {
  const [activeTab, setActiveTab] = useState<SetupTab>("build");
  const buildTabRef = useRef<HTMLButtonElement>(null);
  const portalTabRef = useRef<HTMLButtonElement>(null);

  const handleTabKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const next: SetupTab = activeTab === "build" ? "portal" : "build";
      setActiveTab(next);
      if (next === "build") buildTabRef.current?.focus();
      else portalTabRef.current?.focus();
    }
  };

  return (
    <section id="setup" aria-labelledby="setup-heading" className="py-16 sm:py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Honest Release Status + System Requirements */}
          <div className="lg:col-span-5">
            <h2 id="setup-heading" className="heading-section text-[var(--ink-primary)]">
              System requirements & setup.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[var(--ink-secondary)]">
              Kyo Presence (`v0.1.0`) is under active open-source development. You can watch GitHub
              Releases for the upcoming signed NSIS installer or compile your own `.exe` from source
              in minutes.
            </p>

            {/* Honest release status box (R-38, C-5) */}
            <div className="mt-6 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-panel)] p-5">
              <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--ink-primary)]">
                <WindowsIcon className="h-4 w-4 text-[var(--accent)]" />
                <span>Windows Build Status · v0.1.0</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                The release workflow compiles{" "}
                <code className="font-mono-tech text-xs">KyoPresence-Installer.exe</code> via Tauri
                NSIS. Prebuilt public binaries are published on the GitHub Releases page as tags
                ship.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <a
                  href="https://github.com/erezeth/KyoPresence/releases"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)]"
                >
                  <WindowsIcon className="h-4 w-4" />
                  <span>Check GitHub Releases</span>
                </a>
                <a
                  href="https://github.com/erezeth/KyoPresence"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)]"
                >
                  <GitHubIcon className="h-4 w-4" />
                  <span>Browse Source</span>
                </a>
              </div>
            </div>

            {/* Concrete requirements list */}
            <div className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5">
              <h3 className="text-sm font-bold text-[var(--ink-primary)]">Runtime Requirements</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[var(--ink-secondary)]">
                <li className="flex gap-2.5">
                  <span aria-hidden="true" className="font-bold text-[var(--accent)]">
                    ·
                  </span>
                  <span>
                    <strong className="font-semibold text-[var(--ink-primary)]">
                      Windows 10 (1809+) or Windows 11
                    </strong>{" "}
                    with WinRT System Media Transport Controls.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span aria-hidden="true" className="font-bold text-[var(--accent)]">
                    ·
                  </span>
                  <span>
                    <strong className="font-semibold text-[var(--ink-primary)]">
                      Apple Music from Microsoft Store.
                    </strong>{" "}
                    Classic iTunes for Windows is not supported because it does not publish SMTC.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span aria-hidden="true" className="font-bold text-[var(--accent)]">
                    ·
                  </span>
                  <span>
                    <strong className="font-semibold text-[var(--ink-primary)]">
                      Discord desktop client
                    </strong>{" "}
                    running on the same Windows account.
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* Right Column: WAI-ARIA Tabbed Build & Discord Portal Guide */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 sm:p-7">
              <div
                role="tablist"
                aria-label="Setup guides"
                onKeyDown={handleTabKeyDown}
                className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-4"
              >
                <button
                  ref={buildTabRef}
                  id="tab-build"
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "build"}
                  aria-controls="panel-build"
                  tabIndex={activeTab === "build" ? 0 : -1}
                  onClick={() => setActiveTab("build")}
                  className={`inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold transition-colors ${
                    activeTab === "build"
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  Build Installer (.exe)
                </button>
                <button
                  ref={portalTabRef}
                  id="tab-portal"
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "portal"}
                  aria-controls="panel-portal"
                  tabIndex={activeTab === "portal" ? 0 : -1}
                  onClick={() => setActiveTab("portal")}
                  className={`inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold transition-colors ${
                    activeTab === "portal"
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  Custom "Listening to Apple Music" Header
                </button>
              </div>

              {activeTab === "build" ? (
                <div
                  id="panel-build"
                  role="tabpanel"
                  aria-labelledby="tab-build"
                  className="mt-6 space-y-5"
                >
                  <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                    Requires{" "}
                    <strong className="font-semibold text-[var(--ink-primary)]">Node.js 20+</strong>{" "}
                    and{" "}
                    <strong className="font-semibold text-[var(--ink-primary)]">
                      Rust (2021 edition)
                    </strong>{" "}
                    with either the MSVC or GNU MinGW-w64 toolchain. A default Discord Client ID is
                    already configured in{" "}
                    <code className="font-mono-tech text-xs text-[var(--ink-primary)]">
                      src-tauri/src/discord/mod.rs
                    </code>
                    .
                  </p>

                  <CopyCodeBlock
                    label="PowerShell · Build NSIS Installer"
                    code={BUILD_COMMANDS}
                  />
                  <p className="text-xs text-[var(--ink-muted)]">
                    Outputs{" "}
                    <code className="font-mono-tech break-all text-[var(--ink-primary)]">
                      src-tauri/target/release/bundle/nsis/KyoPresence-Installer.exe
                    </code>
                    .
                  </p>

                  <CopyCodeBlock
                    label="PowerShell · Run in Development Mode"
                    code={DEV_COMMANDS}
                  />
                </div>
              ) : (
                <div
                  id="panel-portal"
                  role="tabpanel"
                  aria-labelledby="tab-portal"
                  className="mt-6 space-y-4"
                >
                  <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                    Discord uses <code className="font-mono-tech text-xs">status_display_type: 0</code>{" "}
                    for <code className="font-mono-tech text-xs">Listening</code> activities, meaning
                    the header text always follows your Discord Application's portal name and cannot
                    be overridden from client code.
                  </p>

                  <ol className="space-y-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
                    <li className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                      <div>
                        <strong className="font-semibold text-[var(--ink-primary)]">
                          1. Create a Discord Application:
                        </strong>{" "}
                        Choose <em>New Application</em> in the Discord Developer Portal and name it{" "}
                        <strong className="text-[var(--ink-primary)]">Apple Music</strong>.
                      </div>
                      <a
                        href="https://discord.com/developers/applications"
                        target="_blank"
                        rel="noreferrer"
                        className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)]"
                      >
                        Open Discord Developer Portal
                      </a>
                    </li>
                    <li className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                      <strong className="font-semibold text-[var(--ink-primary)]">
                        2. Upload the static Rich Presence icon:
                      </strong>{" "}
                      Under <em>Rich Presence &gt; Art Assets</em>, upload a 512x512 icon with the
                      asset key <code className="font-mono-tech break-all text-[var(--ink-primary)]">apple_music</code>.
                    </li>
                    <li className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                      <strong className="font-semibold text-[var(--ink-primary)]">
                        3. Set DISCORD_CLIENT_ID &amp; restart Discord:
                      </strong>{" "}
                      Replace <code className="font-mono-tech break-all text-[var(--ink-primary)]">DISCORD_CLIENT_ID</code>{" "}
                      in <code className="font-mono-tech break-all text-[var(--ink-primary)]">src-tauri/src/discord/mod.rs</code>,
                      rebuild, and restart both Discord and Kyo Presence so Discord refreshes its
                      cached application name.
                    </li>
                  </ol>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
