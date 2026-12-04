<div align="center">
  <img src="src-tauri/icons/icon.svg" width="180" height="180" alt="Kyo Presence icon" />

  <h1>Kyo Presence</h1>

  <p>Apple Music playback as Discord Rich Presence for Windows. Tray app, no polling, synced progress bar, artwork from the public iTunes catalog. Rust + Tauri 2 + React.</p>

  <p>
    <img src="https://img.shields.io/badge/Windows-10%20%7C%2011-0078D6?logo=windows&logoColor=white" alt="Windows 10 and 11" />
    <img src="https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white" alt="Tauri 2" />
    <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black" alt="React 18" />
    <img src="https://img.shields.io/badge/Rust-2021-000000?logo=rust&logoColor=white" alt="Rust 2021" />
  </p>

  <p>
    <strong>Status:</strong> under active development. The first public Windows build is coming soon in
    <a href="https://github.com/erezeth/AppleMusic-RPC/releases">Releases</a>.
  </p>
</div>

## What it does

Kyo Presence reads the current Apple Music track from the Windows media session and shows it on Discord. It runs in the tray, starts with Windows if you want, and keeps listening history off disk. The only network call is the optional iTunes artwork lookup.

- Event-driven Windows SMTC detection. No polling.
- Discord IPC with automatic reconnect and backoff.
- Album artwork on the dashboard and in Discord when the iTunes catalog has a match. Only the public artwork URL is sent to Discord.
- Progress bar driven by start/end timestamps, not per-second IPC. The dashboard follows seeks and loop resets, and keeps the last total duration when Apple Music drops the timeline at the end of a track.
- The large album image links to the [GitHub repository](https://github.com/erezeth/KyoPresence), plus a **View Repository** button. `Kyo Presence` is shown as the asset text below the track/album line.
- Safe config writes with corrupt-file quarantine.
- Single instance: launching the app again focuses the existing window.

## Requirements

- Windows 10 1809+ or Windows 11
- Apple Music from the Microsoft Store. iTunes classic is not supported because it does not publish SMTC.
- Discord desktop app running on the same machine.
- Internet access for album artwork lookup. Without it, the app still works with the static Discord icon.
- To build: Rust with a GNU MinGW-w64 or MSVC toolchain, and Node 20+.

## Setup

1. **Discord application is already configured.** `DISCORD_CLIENT_ID` in `src-tauri/src/discord/mod.rs` uses the app ID from `docs/todo/application-id.txt`. To use your own app, create one at https://discord.com/developers/applications, choose *New Application*, and replace that constant.
2. Optional: upload a 512x512 image under *Rich Presence > Art Assets* with the key `apple_music`. Without it the presence has no image.

## Develop

```powershell
npm install
npm run tauri dev
```

## Build an installer

```powershell
npm run tauri build
# -> src-tauri/target/release/bundle/nsis/KyoPresence-Installer.exe
```

## How it works

- `media/smtc.rs` subscribes to Windows SMTC events (`SessionsChanged`, `MediaPropertiesChanged`, `PlaybackInfoChanged`, `TimelinePropertiesChanged`) and only reads sessions whose AUMID starts with `AppleInc.AppleMusicWin`. No polling.
- `app.rs` turns a track and your settings into the desired presence, debounces clears (`clear_delay_ms`), and only sends when the presence changes. Presence is pushed on a fixed 3s tick, so fast skips collapse into one update.
- `artwork.rs` looks up the artwork URL from the iTunes Search API (`country=ID`, then `US`) and caches by artist/album in memory. One lookup runs at a time; the 3s tick picks up the result.
- `discord/ipc.rs` owns the Discord named-pipe connection with exponential backoff reconnect (5, 10, 20, 30 seconds).
- Progress in Discord comes from start/end timestamps, so Discord animates the bar itself and the app sends nothing per second.
- Settings live in `%APPDATA%\KyoPresence\config.json` and save on every change.

## Known limits

- **Album artwork needs an iTunes match and internet.** The lookup sends the track title, artist, and album to Apple's iTunes Search API. If there is no match, Discord keeps the static `apple_music` asset. Artwork is never uploaded; Discord fetches the public URL.
- Discord shows **"Listening to <Discord application name>"** using activity type `Listening`. The payload sets `status_display_type: 0` (name), so the header follows the app name. Rename the Discord application to **Apple Music** in the Developer Portal for that header; this cannot be set from code. Restart Discord and Kyo Presence after renaming so the cached app name refreshes. The body shows the track title, then `Album - Artist`, then `Kyo Presence` as the asset text. The large image links to the repository. The progress bar stays animated from timestamps.
- Presence mirrors the **Windows media session**. Apple Music occasionally reports no timeline for radio or streams. The progress bar is omitted rather than guessed.
- Pausing keeps the last presence unless *Clear presence when music is paused* is on.

## Privacy

No telemetry and no history file. When album artwork is enabled, the app sends the track title, artist, and album to Apple's iTunes Search API and caches the result in memory. The only other IPC is the local Discord pipe (`\\.\pipe\discord-ipc-*`). Track metadata exists in memory only.
