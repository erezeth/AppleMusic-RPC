# Kyo Presence: Web Showcase Design System

Dial: ENERGY 3 / RHYTHM 3 / MOTION 2

## Design Read

Reading this as: open-source Windows desktop utility showcase for Apple Music & Discord users, in a Studio Audio Editorial style, dial ENERGY 3 / RHYTHM 3 / MOTION 2.

## Identity & Character

Kyo Presence bridges Windows System Media Transport Controls (`AppleInc.AppleMusicWin`) to Discord Rich Presence over a local named pipe without polling, telemetry, or cloud uploads. The web showcase translates that engineering discipline into a tactile **Studio Audio Editorial** aesthetic: high-contrast typographic authority, grounded matte surfaces, a single coral-rose signal accent taken directly from the desktop app (`#ff6178`), and a recurring **transient waveform + terminal dot** motif derived from `src-tauri/icons/icon.svg`.

## Color System (2 Core Surfaces + 1 Deliberate Accent)

### Dark Theme (Default: matches Kyo Presence desktop app & Discord dark client)
- `--bg-canvas`: `#090b0f` (Primary obsidian background from `src/index.css`)
- `--bg-panel`: `#11151d` (Secondary elevated surface)
- `--bg-elevated`: `#171c26` (Interactive control surface)
- `--ink-primary`: `#f4f4f5` (17.8:1 contrast on canvas)
- `--ink-secondary`: `#c8ccd6` (12.1:1 contrast on canvas)
- `--ink-muted`: `#9ca3b0` (7.5:1 contrast on canvas; >= 5.7:1 on elevated panels)
- `--accent`: `#ff6178` (6.35:1 contrast on `#090b0f`; button text on accent uses `#090b0f` ink)
- `--border-subtle`: `rgba(255, 255, 255, 0.11)`

### Light Theme (Warm Archival Studio Paper: full parity via theme toggle)
- `--bg-canvas`: `#f6f4ef` (Warm paper base, avoiding sterile pure-white default)
- `--bg-panel`: `#eae6dc` (Secondary stone surface)
- `--bg-elevated`: `#ffffff` (Interactive control surface)
- `--ink-primary`: `#111318` (16.9:1 contrast on canvas)
- `--ink-secondary`: `#2e333d` (11.2:1 contrast on canvas)
- `--ink-muted`: `#4e5563` (6.8:1 contrast on canvas; >= 5.9:1 on stone panels)
- `--accent`: `#be123c` (6.1:1 contrast on `#f6f4ef`; `#ffffff` text on `#be123c` is 6.7:1)
- `--border-subtle`: `rgba(17, 19, 24, 0.14)`

## Typography

- **Display & Section Headings**: `Bricolage Grotesque` (600, 700, 800): Expressive editorial proportions inspired by vinyl liner notes and studio hardware labels, giving ENERGY 3 scale without AI-default sans fonts.
- **Body & UI Controls**: `Plus Jakarta Sans` (400, 500, 600, 700): Crisp geometric-humanist legibility for dense technical copy, form labels, and interactive toggles.
- **Technical Identifiers & Code**: `IBM Plex Mono` (400, 500): Restricted strictly to literal Windows AUMIDs, named pipes (`\\.\pipe\discord-ipc-*`), file paths, and PowerShell build commands; never used for headings or wide-tracked uppercase labels.

## Identity Motif

The **Transient Signal Line + Terminal Node** (`───╱╲╱───●`) from `src-tauri/icons/icon.svg` repeats as a structural divider, brand emblem, and interactive SMTC signal visualizer, visually encoding "quiet until an event happens".

## Decision Log (R-31 One-Line Reasons)

- **Palette**: Inherits `#090b0f`, `#11151d`, `#f4f4f5`, and `#ff6178` directly from Kyo Presence's Tauri stylesheet (`src/index.css`), paired with a warm-paper light mode (`#f6f4ef` + `#be123c`) so every text pair exceeds WCAG AA 4.5:1.
- **Accent Dose**: Reserves coral-rose (`#ff6178` / `#be123c`) exclusively for the primary CTA, active waveform signal, and live playback progress bar so focal points command immediate attention.
- **Typography**: Pairs `Bricolage Grotesque` headlines with `Plus Jakarta Sans` UI text and `IBM Plex Mono` code literals to marry music-editorial personality with systems-software clarity.
- **Layout & Rhythm (RHYTHM 3)**: Alternates an asymmetric 5/7 hero split, a full-width dual-window interactive simulator, a sticky 4/8 signal-anatomy narrative, a full-bleed privacy manifesto table, tabbed build instructions, and a compact `<details>` FAQ so no two sections share a composition.
- **Spacing**: Uses a fluid vertical rhythm (`56px–72px` on mobile, `96px–128px` on desktop) with tighter `16px–24px` internal workbench grouping to separate narrative reading from hands-on controls.
- **Interactive Simulator Instead of Feature Cards**: Replaces generic feature card grids with a working side-by-side Kyo Presence + Discord Rich Presence workbench supporting real settings toggles, custom track inputs, and empty/loading/error states.
- **Glass, Shadow & Glow Dose Caps**: Limits `backdrop-filter` strictly to the compact sticky header (1 element), elevation shadow strictly to the interactive simulator windows (1 focal stage), and subtle ambient glow strictly behind the active album sleeve in the simulator (1 element).
- **Icons & Illustrations**: Uses official `icon.svg`, bespoke 2px round-cap audio/pipe vector glyphs, and a custom `hero-bridge.svg` diagram directly depicting SMTC-to-Discord IPC flow rather than generic stock libraries.
- **Motion (MOTION 2)**: Uses one-shot scroll-reveal transitions (`380ms` ease-out) to pace section entry and user-triggered SMTC signal pulses, halting completely under `prefers-reduced-motion: reduce`.
