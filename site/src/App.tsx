import { useEffect, useRef, useState } from "react";
import { ArchitectureSection } from "./components/ArchitectureSection";
import {
  CloseIcon,
  GitHubIcon,
  KyoMark,
  MenuIcon,
  MoonIcon,
  PlusMinusIcon,
  SignalMotif,
  SunIcon,
} from "./components/Icons";
import { SetupSection } from "./components/SetupSection";
import { Simulator } from "./components/Simulator";

type Theme = "dark" | "light";

const NAV_ITEMS = [
  { href: "#simulator", label: "Simulator" },
  { href: "#architecture", label: "How It Works" },
  { href: "#privacy", label: "Privacy" },
  { href: "#setup", label: "Setup & Build" },
  { href: "#faq", label: "FAQ" },
];

const DATA_BOUNDARIES = [
  {
    surface: "Track title, artist & album",
    origin: "Windows SMTC (AppleInc.AppleMusicWin)",
    destination: "Local Discord pipe (\\\\.\\pipe\\discord-ipc-*)",
    persistence: "RAM only; never logged to disk",
  },
  {
    surface: "Album cover bytes",
    origin: "Windows SMTC stream in memory",
    destination: "Local Kyo Presence window only",
    persistence: "Never uploaded; Discord gets static app icon",
  },
  {
    surface: "Playback timestamps",
    origin: "Computed start_ms / end_ms pair",
    destination: "Local Discord pipe on play or seek",
    persistence: "Transient; zero per-second polling",
  },
  {
    surface: "App preferences",
    origin: "Dashboard & Settings toggles",
    destination: "%APPDATA%\\KyoPresence\\config.json",
    persistence: "Local JSON with .corrupt backup quarantine",
  },
  {
    surface: "Telemetry & analytics",
    origin: "None",
    destination: "0 outbound HTTP / WebSocket requests",
    persistence: "No network permissions used",
  },
];

const FAQ_ITEMS = [
  {
    q: "Why does Discord display a static app icon instead of dynamic album artwork?",
    a: "Discord Rich Presence requires a publicly reachable HTTPS URL to render dynamic artwork. Windows SMTC only provides raw image bytes in local memory, so showing cover art on Discord would require uploading every song you play to an external image host or querying a third-party catalog API. Kyo Presence keeps your listening habits strictly offline: your dashboard displays the cover locally, while Discord receives a clean static icon.",
  },
  {
    q: "Does Kyo Presence work with classic iTunes for Windows or Apple Music in a browser?",
    a: "No. Classic iTunes for Windows does not publish sessions to Windows System Media Transport Controls (SMTC). Kyo Presence specifically filters for the Microsoft Store Apple Music app (AUMID prefix AppleInc.AppleMusicWin) so YouTube tabs, browsers, or other media players never overwrite your music presence.",
  },
  {
    q: 'How can I make the Discord header say "Listening to Apple Music" instead of "Listening to Kyo Presence"?',
    a: 'For Listening activities with status_display_type set to 0, Discord always prints the application name registered in the Discord Developer Portal. Create your own application at discord.com/developers/applications named "Apple Music", upload a 512x512 asset keyed "apple_music", paste your Client ID into src-tauri/src/discord/mod.rs, rebuild, and restart Discord to clear its cached app name.',
  },
  {
    q: "Why is the playback progress bar hidden during Apple Music live radio stations?",
    a: "Apple Music occasionally omits track duration and timeline bounds on live radio broadcasts or unindexed streams. Rather than inventing a fake duration, Kyo Presence omits start_ms and end_ms so Discord cleanly displays the station and track title without a broken progress bar.",
  },
  {
    q: "What happens if I skip tracks rapidly or launch Discord after Apple Music is already playing?",
    a: "Rapid skips within a 3-second window collapse into a single presence update so you never hit Discord IPC rate limits. If Discord is closed when you start listening, the Rust IPC worker automatically retries the local named pipe using exponential backoff (5s, 10s, 20s, and 30s) and publishes your current track as soon as Discord comes online.",
  },
];

function FaqDisclosure({ q, a, defaultOpen = false }: { q: string; a: string; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details
      open={open}
      onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}
      className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] transition-colors open:border-[var(--border-strong)]"
    >
      <summary className="flex min-h-14 items-center justify-between gap-4 px-5 py-4 text-left text-base font-semibold text-[var(--ink-primary)] sm:px-6">
        <span>{q}</span>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] transition-colors group-hover:border-[var(--accent)]">
          <PlusMinusIcon open={open} />
        </span>
      </summary>
      <div className="border-t border-[var(--border-subtle)] px-5 py-4 text-sm leading-relaxed text-[var(--ink-secondary)] sm:px-6 sm:text-base">
        {a}
      </div>
    </details>
  );
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof document !== "undefined") {
      const current = document.documentElement.getAttribute("data-theme");
      if (current === "light" || current === "dark") return current;
    }
    return "dark";
  });

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("kyo-theme", theme);
    } catch {
      // Ignore storage failures in restricted browsing modes.
    }
  }, [theme]);

  // Close mobile drawer on Escape and restore focus to trigger button (R-32)
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  // MOTION 2: one-shot scroll reveal respecting prefers-reduced-motion
  useEffect(() => {
    const blocks = Array.from(document.querySelectorAll<HTMLElement>(".reveal-block"));
    if (
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      blocks.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    blocks.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const toggleTheme = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Skip Navigation Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[var(--accent)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-[var(--accent-ink)]"
      >
        Skip to main content
      </a>

      {/* Compact Sticky Header (Glass dose cap: sole blurred element on page) */}
      <header
        className="sticky top-0 z-40 border-b border-[var(--border-subtle)] backdrop-blur-md"
        style={{ backgroundColor: "var(--nav-glass)" }}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <a
            href="#top"
            className="inline-flex min-h-11 items-center gap-2.5 rounded-lg pr-2 font-bold text-[var(--ink-primary)]"
          >
            <KyoMark className="h-8 w-8 shrink-0" />
            <span className="text-base tracking-tight">Kyo Presence</span>
          </a>

          {/* Desktop Navigation */}
          <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="inline-flex min-h-11 items-center rounded-lg px-3.5 text-sm font-medium whitespace-nowrap text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Header Actions: Theme Switch + GitHub + Labeled Mobile Menu Trigger */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
            >
              {theme === "dark" ? <SunIcon /> : <MoonIcon />}
              <span className="ml-2 hidden sm:inline">
                {theme === "dark" ? "Light" : "Dark"}
              </span>
            </button>

            <a
              href="https://github.com/erezeth/KyoPresence"
              target="_blank"
              rel="noreferrer"
              aria-label="Open Kyo Presence GitHub repository"
              className="hidden min-h-11 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 text-sm font-semibold whitespace-nowrap text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)] sm:inline-flex"
            >
              <GitHubIcon className="h-4 w-4" />
              <span>GitHub</span>
            </a>

            <button
              ref={menuButtonRef}
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-panel)] px-3 text-sm font-semibold text-[var(--ink-primary)] lg:hidden"
            >
              {mobileMenuOpen ? <CloseIcon /> : <MenuIcon />}
              <span>Menu</span>
            </button>
          </div>
        </div>

        {/* Mobile Reflow Navigation Sheet */}
        {mobileMenuOpen && (
          <nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            className="border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-4 lg:hidden"
          >
            <ul className="flex flex-col gap-1.5">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
              <li className="pt-2">
                <a
                  href="https://github.com/erezeth/KyoPresence"
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-ink)]"
                >
                  <GitHubIcon className="h-4 w-4" />
                  <span>View GitHub Repository</span>
                </a>
              </li>
            </ul>
          </nav>
        )}
      </header>

      <main id="main-content">
        {/* Section 1: Asymmetric Studio Editorial Hero (5 / 7 split on desktop) */}
        <section
          id="top"
          aria-labelledby="hero-heading"
          className="py-12 sm:py-16 lg:py-24"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-6">
                <SignalMotif className="mb-5 h-6 w-32 text-[var(--ink-primary)]" />

                <h1 id="hero-heading" className="display-hero text-[var(--ink-primary)]">
                  Your Apple Music session, live on Discord. Nothing leaves your PC.
                </h1>

                <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--ink-secondary)] sm:text-lg">
                  Kyo Presence subscribes to native Windows media events from the Microsoft Store
                  Apple Music app and pushes Rich Presence over a local named pipe. Zero background
                  polling, zero listening history files, and zero uploaded cover art.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <a
                    href="#simulator"
                    className="inline-flex min-h-12 items-center justify-center rounded-lg bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] sm:text-base"
                  >
                    Open Live Simulator
                  </a>
                  <a
                    href="https://github.com/erezeth/KyoPresence"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-panel)] px-5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)] sm:text-base"
                  >
                    <GitHubIcon className="h-4 w-4" />
                    <span>Inspect Source on GitHub</span>
                  </a>
                </div>

                <dl className="mt-8 grid grid-cols-2 gap-4 border-t border-[var(--border-subtle)] pt-6 sm:grid-cols-3">
                  <div>
                    <dt className="text-xs text-[var(--ink-muted)]">Target OS</dt>
                    <dd className="mt-1 text-sm font-bold text-[var(--ink-primary)]">
                      Windows 10 &amp; 11
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--ink-muted)]">Desktop Core</dt>
                    <dd className="mt-1 text-sm font-bold text-[var(--ink-primary)]">
                      Tauri 2 + Rust 2021
                    </dd>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <dt className="text-xs text-[var(--ink-muted)]">License &amp; Release</dt>
                    <dd className="mt-1 text-sm font-bold text-[var(--ink-primary)]">
                      GPL-3.0 · v0.1.0 Dev
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Hero Product Bridge Diagram (R-40: HTML img, explicit width/height, fetchpriority="high", never lazy) */}
              <div className="lg:col-span-6">
                <div className="overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[#0b0e14] p-2 sm:p-3">
                  <img
                    src="./hero-bridge.svg"
                    alt="Diagram showing Apple Music Windows SMTC events processed in memory by Kyo Presence and sent to Discord Rich Presence over a local named pipe with zero outbound network bytes."
                    width={640}
                    height={460}
                    fetchPriority="high"
                    className="h-auto w-full rounded-xl"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Interactive Dual-Window Workbench */}
        <div className="reveal-block">
          <Simulator />
        </div>

        {/* Section 3: Asymmetric Sticky Signal Anatomy */}
        <div className="reveal-block">
          <ArchitectureSection />
        </div>

        {/* Section 4: Full-Bleed Privacy Boundary Band & Responsive Data Matrix */}
        <section
          id="privacy"
          aria-labelledby="privacy-heading"
          className="reveal-block border-y border-[var(--border-subtle)] bg-[var(--bg-band)] py-16 sm:py-20 lg:py-28"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <p className="font-mono-tech text-xs font-medium text-[var(--accent)]">
                Local-Only Data Boundary · \\.\pipe\discord-ipc-*
              </p>
              <h2 id="privacy-heading" className="heading-section mt-2 text-[var(--ink-primary)]">
                Why your album cover stays on your desk.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[var(--ink-secondary)]">
                Most Rich Presence tools upload your current track query or cover image to a remote
                proxy just to hand Discord a public image URL. Kyo Presence draws a hard line:
                nothing you listen to is worth leaking to an external server. Every byte stays inside
                local Windows memory and your local Discord named pipe.
              </p>
            </div>

            {/* Single semantic table that reflows cleanly into stacked rows on narrow phones without overflow */}
            <div className="mt-10 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="hidden border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--ink-secondary)] md:table-header-group">
                  <tr>
                    <th scope="col" className="px-6 py-4">
                      Data Surface
                    </th>
                    <th scope="col" className="px-6 py-4">
                      Source
                    </th>
                    <th scope="col" className="px-6 py-4">
                      Destination
                    </th>
                    <th scope="col" className="px-6 py-4">
                      Retention Policy
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {DATA_BOUNDARIES.map((row) => (
                    <tr
                      key={row.surface}
                      className="block p-5 md:table-row md:p-0"
                    >
                      <th
                        scope="row"
                        className="block font-bold text-[var(--ink-primary)] md:table-cell md:px-6 md:py-4"
                      >
                        {row.surface}
                      </th>
                      <td className="mt-1.5 block text-xs text-[var(--ink-secondary)] md:mt-0 md:table-cell md:px-6 md:py-4 md:text-sm">
                        <span className="font-semibold text-[var(--ink-muted)] md:hidden">
                          Source:{" "}
                        </span>
                        <span className="font-mono-tech break-words text-xs">{row.origin}</span>
                      </td>
                      <td className="mt-1 block text-xs text-[var(--ink-secondary)] md:mt-0 md:table-cell md:px-6 md:py-4 md:text-sm">
                        <span className="font-semibold text-[var(--ink-muted)] md:hidden">
                          Destination:{" "}
                        </span>
                        <span className="font-mono-tech break-words text-xs">
                          {row.destination}
                        </span>
                      </td>
                      <td className="mt-1 block text-xs text-[var(--ink-secondary)] md:mt-0 md:table-cell md:px-6 md:py-4 md:text-sm">
                        <span className="font-semibold text-[var(--ink-muted)] md:hidden">
                          Policy:{" "}
                        </span>
                        {row.persistence}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Section 5: Requirements, Release Status & Build Tabs */}
        <div className="reveal-block">
          <SetupSection />
        </div>

        {/* Section 6: Product-Specific Technical FAQ */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="reveal-block border-t border-[var(--border-subtle)] bg-[var(--bg-band)] py-16 sm:py-20 lg:py-28"
        >
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <h2 id="faq-heading" className="heading-section text-[var(--ink-primary)]">
              Technical questions &amp; known limits.
            </h2>
            <p className="mt-3 text-base text-[var(--ink-secondary)]">
              Direct answers about Windows SMTC sessions, Discord Rich Presence constraints, and
              playback edge cases.
            </p>

            <div className="mt-8 space-y-3.5">
              {FAQ_ITEMS.map((item, index) => (
                <FaqDisclosure
                  key={item.q}
                  q={item.q}
                  a={item.a}
                  defaultOpen={index === 0}
                />
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Compact Two-Zone Editorial Footer (not a 4-column template) */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-12">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div>
            <div className="flex items-center gap-3">
              <KyoMark className="h-7 w-7" />
              <span className="text-base font-bold text-[var(--ink-primary)]">Kyo Presence</span>
              <SignalMotif className="hidden h-5 w-24 text-[var(--ink-primary)] sm:block" />
            </div>
            <p className="mt-2.5 max-w-md text-xs leading-relaxed text-[var(--ink-muted)]">
              Local Apple Music Rich Presence for Discord on Windows. Released under the GNU General
              Public License v3.0. Not affiliated with Apple Inc. or Discord Inc.
            </p>
          </div>

          <nav aria-label="Footer links" className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <a
              href="#simulator"
              className="inline-flex min-h-11 items-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Simulator
            </a>
            <a
              href="#architecture"
              className="inline-flex min-h-11 items-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Architecture
            </a>
            <a
              href="#privacy"
              className="inline-flex min-h-11 items-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Privacy
            </a>
            <a
              href="https://github.com/erezeth/KyoPresence"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Repository
            </a>
            <a
              href="https://github.com/erezeth/KyoPresence/releases"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Releases
            </a>
            <a
              href="https://github.com/erezeth/KyoPresence/issues"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Issues
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
