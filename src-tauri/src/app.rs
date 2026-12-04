use crate::artwork::ArtworkResolver;
use crate::config::{config_dir, Config};
use crate::discord::{
    build_activity, client_id_configured, Activity, DiscordState, PresenceCommand,
};
use crate::media::{now_ms, MediaEvent, MediaState, Track};
use serde::Serialize;
use std::collections::hash_map::DefaultHasher;
use std::hash::{Hash, Hasher};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use tauri::menu::{Menu, MenuItemKind};
use tauri::{AppHandle, Emitter};
use tokio::sync::mpsc::UnboundedSender;

#[derive(Clone, Serialize)]
pub struct Snapshot {
    pub config: Config,
    pub track: Option<Track>,
    pub media: MediaState,
    pub discord: DiscordState,
    pub config_warning: Option<String>,
}

struct Inner {
    config: Config,
    config_warning: Option<String>,
    track: Option<Track>,
    media: MediaState,
    discord: DiscordState,
    last_activity: Option<Activity>,
    last_pushed: Option<Track>,
    art_url: Option<String>,
}

/// Single owner of app state. Everything the UI shows is derived from here;
/// the Discord worker is told what to display rather than reading state itself.
pub struct AppState {
    inner: Mutex<Inner>,
    app: AppHandle,
    presence_tx: UnboundedSender<PresenceCommand>,
    retry: Arc<AtomicBool>,
    generation: AtomicU64,
    tray_menu: Mutex<Option<Menu<tauri::Wry>>>,
    artwork: Arc<ArtworkResolver>,
}

impl AppState {
    pub fn new(
        app: AppHandle,
        config: Config,
        config_warning: Option<String>,
        presence_tx: UnboundedSender<PresenceCommand>,
        retry: Arc<AtomicBool>,
        tray_menu: Menu<tauri::Wry>,
    ) -> Self {
        let discord = if !config.discord_enabled {
            DiscordState::Disabled
        } else if client_id_configured() {
            DiscordState::Connecting
        } else {
            DiscordState::NotConfigured
        };
        Self {
            inner: Mutex::new(Inner {
                config,
                config_warning,
                track: None,
                media: MediaState::NoAppleMusic,
                discord,
                last_activity: None,
                last_pushed: None,
                art_url: None,
            }),
            app,
            presence_tx,
            retry,
            generation: AtomicU64::new(0),
            tray_menu: Mutex::new(Some(tray_menu)),
            artwork: Arc::new(ArtworkResolver::default()),
        }
    }

    pub fn snapshot(&self) -> Snapshot {
        let inner = self.inner.lock().unwrap();
        let mut track = inner.track.clone();
        if let Some(track) = &mut track {
            if !inner.config.show_album_art {
                track.art = None;
            }
        }
        Snapshot {
            config: inner.config.clone(),
            track,
            media: inner.media,
            discord: if inner.config.discord_enabled {
                inner.discord.clone()
            } else {
                DiscordState::Disabled
            },
            config_warning: inner.config_warning.clone(),
        }
    }

    /// SMTC fires on every position tick, far more than the UI needs. Update
    /// state each time, but repaint only when something visible changed. The 3s
    /// tick, not media events, is what talks to Discord.
    pub fn on_media(self: &Arc<Self>, event: MediaEvent) {
        let changed = {
            let mut inner = self.inner.lock().unwrap();
            let before = media_key(&inner);
            match event {
                MediaEvent::Unavailable => {
                    inner.media = MediaState::NoAppleMusic;
                    inner.track = None;
                }
                MediaEvent::Snapshot(Some(mut track)) => {
                    keep_duration(inner.track.as_ref(), &mut track);
                    inner.media = if track.playing {
                        MediaState::Playing
                    } else {
                        MediaState::Paused
                    };
                    inner.track = Some(track);
                }
                MediaEvent::Snapshot(None) => {
                    inner.media = MediaState::Idle;
                    inner.track = None;
                }
            }
            // Compare against what the dashboard last showed, not the previous
            // SMTC tick: one missed repaint (loop/seek) must not strand the UI.
            media_key(&inner) != before
                || matches!(
                    (inner.last_pushed.as_ref(), inner.track.as_ref()),
                    (Some(prev), Some(next)) if position_jumped(prev, next)
                )
        };
        if changed {
            self.push_state();
        }
    }

    pub fn set_discord(self: &Arc<Self>, state: DiscordState) {
        self.inner.lock().unwrap().discord = state;
        self.push_state();
    }

    pub fn update_config(self: &Arc<Self>, mut config: Config) -> Result<Snapshot, String> {
        config.validate();
        let autostart_changed =
            self.inner.lock().unwrap().config.start_with_windows != config.start_with_windows;

        config
            .save(&config_dir())
            .map_err(|e| format!("could not save settings: {e}"))?;

        if autostart_changed {
            use tauri_plugin_autostart::ManagerExt;
            let manager = self.app.autolaunch();
            let result = if config.start_with_windows {
                manager.enable()
            } else {
                manager.disable()
            };
            if let Err(err) = result {
                log::warn!("could not update Windows autostart: {err}");
            }
        }

        let auto_reconnect = config.discord_auto_reconnect;
        {
            let mut inner = self.inner.lock().unwrap();
            inner.config = config;
            inner.config_warning = None;
        }
        self.retry.store(auto_reconnect, Ordering::Relaxed);
        self.recompute();
        Ok(self.snapshot())
    }

    pub fn toggle_presence(self: &Arc<Self>) {
        let mut config = self.inner.lock().unwrap().config.clone();
        config.rich_presence_enabled = !config.rich_presence_enabled;
        if let Err(err) = self.update_config(config) {
            log::warn!("{err}");
        }
    }

    pub fn minimize_to_tray(&self) -> bool {
        self.inner.lock().unwrap().config.minimize_to_tray
    }

    /// Send the desired presence only when it changed. Runs on a fixed 3s tick
    /// so rapid skips collapse into one update instead of one per skip.
    pub fn sync_presence(self: &Arc<Self>) {
        let mut pending: Option<(u64, u64)> = None;
        {
            let mut inner = self.inner.lock().unwrap();
            let art_url = match (&inner.track, inner.config.show_album_art) {
                (Some(track), true) => self.artwork.lookup(track),
                _ => None,
            };
            if inner.art_url != art_url {
                log::info!("artwork url: {art_url:?}");
            }
            inner.art_url = art_url;
            match desired_of(&inner) {
                Some(activity) => {
                    if inner.last_activity.as_ref() != Some(&activity) {
                        // A real change cancels any pending clear.
                        self.generation.fetch_add(1, Ordering::SeqCst);
                        inner.last_activity = Some(activity.clone());
                        self.send(PresenceCommand::Set(activity));
                    }
                }
                None => {
                    if inner.last_activity.is_some() {
                        let generation = self.generation.load(Ordering::SeqCst);
                        pending = Some((generation, inner.config.clear_delay_ms));
                    }
                }
            }
        }

        match pending {
            None => {}
            Some((generation, 0)) => self.finish_clear(generation),
            Some((generation, delay_ms)) => {
                // Pause/track-change debounce: a real change bumps the
                // generation and cancels this clear.
                let state = self.clone();
                tauri::async_runtime::spawn(async move {
                    tokio::time::sleep(std::time::Duration::from_millis(delay_ms)).await;
                    state.finish_clear(generation);
                });
            }
        }
    }

    /// Apply config changes immediately: presence plus a fresh snapshot.
    pub fn recompute(self: &Arc<Self>) {
        self.sync_presence();
        self.push_state();
    }

    fn finish_clear(&self, generation: u64) {
        let cleared = {
            let mut inner = self.inner.lock().unwrap();
            self.generation.load(Ordering::SeqCst) == generation
                && desired_of(&inner).is_none()
                && inner.last_activity.take().is_some()
        };
        if cleared {
            self.send(PresenceCommand::Clear);
            self.push_state();
        }
    }

    fn send(&self, command: PresenceCommand) {
        if self.presence_tx.send(command).is_err() {
            log::warn!("Discord worker is gone; presence command dropped");
        }
    }

    fn push_state(&self) {
        let snapshot = self.snapshot();
        {
            let mut inner = self.inner.lock().unwrap();
            inner.last_pushed = inner.track.clone();
        }
        if let Err(err) = self.app.emit("state", &snapshot) {
            log::warn!("could not emit state: {err}");
        }
        self.sync_tray(&snapshot);
    }

    fn sync_tray(&self, snapshot: &Snapshot) {
        // Do not hold the menu lock while calling menu methods: those block
        // until the main thread runs them, which can deadlock a tray click.
        let (status, toggle) = {
            let menu_lock = self.tray_menu.lock().unwrap();
            let Some(menu) = menu_lock.as_ref() else {
                return;
            };
            (menu.get("tray_status"), menu.get("tray_toggle"))
        };

        if let Some(MenuItemKind::MenuItem(item)) = status {
            let _ = item.set_text(format!("Discord: {}", snapshot.discord.label()));
        }
        if let Some(MenuItemKind::Check(item)) = toggle {
            let _ = item.set_checked(snapshot.config.rich_presence_enabled);
        }
    }
}

/// What Discord should show right now. Pure, so the whole policy is testable
/// without a running Discord.
/// What the UI must repaint. Position ticks leave this unchanged on purpose.
fn media_key(inner: &Inner) -> (MediaState, Option<String>, Option<u64>, Option<u64>) {
    let art = inner
        .track
        .as_ref()
        .and_then(|t| t.art.as_deref())
        .map(|art| {
            let mut hasher = DefaultHasher::new();
            art.hash(&mut hasher);
            hasher.finish()
        });
    (
        inner.media,
        inner.track.as_ref().map(|t| t.id.clone()),
        art,
        inner.track.as_ref().and_then(|t| t.duration_ms),
    )
}

// shortcut: duration is assumed stable per track id; recheck if Apple Music
// ever changes it mid-track.
fn keep_duration(prev: Option<&Track>, track: &mut Track) {
    if track.duration_ms.is_none() {
        if let Some(prev) = prev {
            if prev.id == track.id {
                track.duration_ms = prev.duration_ms;
            }
        }
    }
}

/// Same track, but the position moved further than normal playback would
/// explain: a seek or a loop reset. Repaint so the dashboard follows it.
fn position_jumped(prev: &Track, next: &Track) -> bool {
    if prev.id != next.id {
        return false;
    }
    let expected = if prev.playing {
        prev.position_ms + now_ms().saturating_sub(prev.position_at)
    } else {
        prev.position_ms
    };
    next.position_ms.abs_diff(expected) > 2_000
}

fn desired_of(inner: &Inner) -> Option<Activity> {
    let config = &inner.config;
    if !config.rich_presence_enabled || !config.discord_enabled || !config.auto_detect {
        return None;
    }
    let Some(track) = inner.track.as_ref() else {
        // Nothing playing: keep the last presence unless we clear on stop.
        return if config.clear_on_stop {
            None
        } else {
            inner.last_activity.clone()
        };
    };
    build_activity(track, config, now_ms(), inner.art_url.clone())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn inner(config: Config, playing: bool) -> Inner {
        Inner {
            config,
            config_warning: None,
            track: Some(Track {
                id: "id".into(),
                app_id: "AppleInc.AppleMusicWin_test!App".into(),
                title: "Song".into(),
                artist: Some("Artist".into()),
                album: None,
                art: None,
                duration_ms: Some(200_000),
                position_ms: 1_000,
                playing,
                position_at: 0,
            }),
            media: if playing {
                MediaState::Playing
            } else {
                MediaState::Paused
            },
            discord: DiscordState::Connected,
            last_activity: None,
            last_pushed: None,
            art_url: None,
        }
    }

    #[test]
    fn media_key_changes_when_art_changes() {
        let mut state = inner(Config::default(), true);
        let before = media_key(&state);
        state.track.as_mut().unwrap().art = Some("data:image/jpeg;base64,new".into());
        assert_ne!(media_key(&state), before);
    }

    #[test]
    fn media_key_changes_when_duration_appears() {
        let mut state = inner(Config::default(), true);
        state.track.as_mut().unwrap().duration_ms = None;
        let before = media_key(&state);
        state.track.as_mut().unwrap().duration_ms = Some(200_000);
        assert_ne!(media_key(&state), before);
    }

    #[test]
    fn last_pushed_position_is_used_for_jump_detection() {
        let mut state = inner(Config::default(), true);
        let mut pushed = state.track.clone().unwrap();
        pushed.position_ms = 199_000;
        pushed.position_at = now_ms();
        state.last_pushed = Some(pushed);
        state.track.as_mut().unwrap().position_ms = 0;
        state.track.as_mut().unwrap().position_at = now_ms();
        assert!(matches!(
            (state.last_pushed.as_ref(), state.track.as_ref()),
            (Some(prev), Some(next)) if position_jumped(prev, next)
        ));
    }

    #[test]
    fn same_track_keeps_duration_when_timeline_drops() {
        let prev = inner(Config::default(), true).track.unwrap();
        let mut next = prev.clone();
        next.duration_ms = None;
        keep_duration(Some(&prev), &mut next);
        assert_eq!(next.duration_ms, Some(200_000));

        let mut other = prev.clone();
        other.id = "other".into();
        other.duration_ms = None;
        keep_duration(Some(&prev), &mut other);
        assert_eq!(other.duration_ms, None);
    }

    #[test]
    fn loop_reset_is_a_position_jump() {
        let mut prev = inner(Config::default(), true).track.unwrap();
        prev.position_ms = 199_000;
        prev.position_at = now_ms();
        let mut next = prev.clone();
        next.position_ms = 0;
        next.position_at = now_ms();
        assert!(position_jumped(&prev, &next));
    }

    #[test]
    fn normal_position_tick_is_not_a_jump() {
        let mut prev = inner(Config::default(), true).track.unwrap();
        prev.position_ms = 100_000;
        prev.position_at = now_ms();
        let mut next = prev.clone();
        next.position_ms = 101_000;
        next.position_at = now_ms();
        assert!(!position_jumped(&prev, &next));
    }

    #[test]
    fn paused_seek_is_a_position_jump() {
        let mut prev = inner(Config::default(), false).track.unwrap();
        prev.position_ms = 100_000;
        prev.position_at = now_ms();
        let mut next = prev.clone();
        next.position_ms = 0;
        next.position_at = now_ms();
        assert!(position_jumped(&prev, &next));
    }

    #[test]
    fn disabled_presence_shows_nothing() {
        let cfg = Config {
            rich_presence_enabled: false,
            ..Config::default()
        };
        assert!(desired_of(&inner(cfg, true)).is_none());
    }

    #[test]
    fn detection_off_shows_nothing() {
        let cfg = Config {
            auto_detect: false,
            ..Config::default()
        };
        assert!(desired_of(&inner(cfg, true)).is_none());
    }

    #[test]
    fn pause_clears_only_when_asked() {
        let keep = Config::default();
        assert!(desired_of(&inner(keep, false)).is_some());

        let clear = Config {
            clear_on_pause: true,
            ..Config::default()
        };
        assert!(desired_of(&inner(clear, false)).is_none());
    }

    #[test]
    fn stopped_keeps_last_presence_when_clear_on_stop_is_off() {
        let cfg = Config {
            clear_on_stop: false,
            ..Config::default()
        };
        let mut state = inner(cfg, false);
        state.track = None;
        state.last_activity = Some(Activity {
            details: "Song".into(),
            state: "Artist".into(),
            start_ms: None,
            end_ms: None,
            large_text: "Kyo Presence".into(),
            art_url: None,
        });
        assert!(desired_of(&state).is_some());

        state.config.clear_on_stop = true;
        assert!(desired_of(&state).is_none());
    }
}
