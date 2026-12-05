pub mod ipc;

use crate::config::Config;
use crate::media::{clean_metadata, truncate_chars, Track};
use serde::Serialize;

/// Your Discord application's ID. Create one at discord.com/developers, then
/// upload a 512x512 icon as asset key `apple_music`.
/// Left as a placeholder on purpose: an empty/invalid ID just shows
/// "Not configured" instead of failing silently.
pub const DISCORD_CLIENT_ID: &str = "1577281476217675850";

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum DiscordState {
    Disabled,
    NotConfigured,
    Connecting,
    Connected,
    Error(String),
}

impl DiscordState {
    pub fn label(&self) -> String {
        match self {
            Self::Disabled => "Disabled".into(),
            Self::NotConfigured => "Not configured".into(),
            Self::Connecting => "Connecting…".into(),
            Self::Connected => "Connected".into(),
            Self::Error(err) => format!("Error: {err}"),
        }
    }
}

pub fn client_id_configured() -> bool {
    DISCORD_CLIENT_ID.len() > 5 && !DISCORD_CLIENT_ID.starts_with("PASTE")
}

/// What Discord should show. Compared field-by-field to avoid redundant RPCs.
#[derive(Clone, Debug, PartialEq)]
pub struct Activity {
    pub details: String,
    pub state: String,
    pub start_ms: Option<u64>,
    pub end_ms: Option<u64>,
    pub art_url: Option<String>,
    pub large_text: Option<String>,
}

pub enum PresenceCommand {
    Set(Activity),
    Clear,
}

/// `None` means "no presence right now" (paused and the user clears on pause).
/// Discord caps details/state at 128 characters.
pub fn build_activity(
    track: &Track,
    cfg: &Config,
    now_ms: u64,
    art_url: Option<String>,
) -> Option<Activity> {
    if !track.playing && cfg.clear_on_pause {
        return None;
    }

    let details = if cfg.show_track_title {
        truncate_chars(&track.title, 128)
    } else {
        String::new()
    };

    let artist = if cfg.show_artist {
        track
            .artist
            .as_deref()
            .map(|artist| truncate_chars(&clean_metadata(artist), 128))
    } else {
        None
    };
    let album = if cfg.show_album {
        track
            .album
            .as_deref()
            .map(|album| truncate_chars(&clean_metadata(album), 128))
    } else {
        None
    };
    // No artist line: let the album take the second line instead of being
    // stranded on the large-image text line.
    let (state, large_text) = match artist {
        Some(artist) => (artist, album),
        None => (album.unwrap_or_default(), None),
    };

    // Discord animates the progress bar from these two timestamps, so no
    // per-second IPC traffic is needed.
    let (start_ms, end_ms) = match (track.playing, cfg.show_progress, track.duration_ms) {
        (true, true, Some(duration)) if duration > 0 => {
            let start = now_ms.saturating_sub(track.position_ms);
            (Some(start), Some(start + duration))
        }
        _ => (None, None),
    };

    Some(Activity {
        details,
        state,
        start_ms,
        end_ms,
        art_url,
        large_text,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn track(playing: bool) -> Track {
        Track {
            id: "id".into(),
            app_id: "AppleInc.AppleMusicWin_test!App".into(),
            title: "Song".into(),
            artist: Some("Artist".into()),
            album: Some("Album".into()),
            art: None,
            duration_ms: Some(200_000),
            position_ms: 45_000,
            playing,
            position_at: 1_000_000,
        }
    }

    #[test]
    fn playing_with_progress_gets_timestamps() {
        let a = build_activity(&track(true), &Config::default(), 1_000_000, None).unwrap();
        assert_eq!(a.details, "Song");
        assert_eq!(a.state, "Artist");
        assert_eq!(a.large_text.as_deref(), Some("Album"));
        assert_eq!(a.start_ms, Some(955_000));
        assert_eq!(a.end_ms, Some(1_155_000));
    }

    #[test]
    fn paused_without_clear_on_pause_drops_timestamps() {
        let cfg = Config::default();
        let a = build_activity(&track(false), &cfg, 1_000_000, None).unwrap();
        assert!(a.start_ms.is_none());
        assert!(a.end_ms.is_none());
    }

    #[test]
    fn paused_with_clear_on_pause_has_no_presence() {
        let cfg = Config {
            clear_on_pause: true,
            ..Config::default()
        };
        assert!(build_activity(&track(false), &cfg, 1_000_000, None).is_none());
    }

    #[test]
    fn album_fills_the_second_line_when_artist_is_hidden() {
        let cfg = Config {
            show_artist: false,
            ..Config::default()
        };
        let a = build_activity(&track(true), &cfg, 1_000_000, None).unwrap();
        assert_eq!(a.state, "Album");
        assert_eq!(a.large_text, None);
    }

    #[test]
    fn hidden_fields_leave_body_empty() {
        let cfg = Config {
            show_track_title: false,
            show_artist: false,
            show_album: false,
            ..Config::default()
        };
        let a = build_activity(&track(true), &cfg, 1_000_000, None).unwrap();
        assert_eq!(a.details, "");
        assert_eq!(a.state, "");
        assert_eq!(a.large_text, None);
    }

    #[test]
    fn hidden_title_keeps_album_info() {
        let cfg = Config {
            show_track_title: false,
            ..Config::default()
        };
        let a = build_activity(&track(true), &cfg, 1_000_000, None).unwrap();
        assert_eq!(a.details, "");
        assert_eq!(a.state, "Artist");
        assert_eq!(a.large_text.as_deref(), Some("Album"));
    }

    #[test]
    fn long_titles_are_truncated_to_discord_limit() {
        let mut t = track(true);
        t.title = "dYZ…".repeat(300);
        let a = build_activity(&t, &Config::default(), 1_000_000, None).unwrap();
        assert_eq!(a.details.chars().count(), 128);
    }

    #[test]
    fn metadata_dashes_are_normalized() {
        let mut t = track(true);
        t.album = Some("Album — Deluxe".into());
        let a = build_activity(&t, &Config::default(), 1_000_000, None).unwrap();
        assert_eq!(a.details, "Song");
        assert_eq!(a.state, "Artist");
        assert_eq!(a.large_text.as_deref(), Some("Album - Deluxe"));
    }
}
