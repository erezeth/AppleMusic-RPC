use super::{art_data_url, clean_metadata, is_target_app, now_ms, track_id, MediaEvent, Track};
use std::sync::{mpsc::channel, Arc, Mutex};
use tokio::sync::mpsc::UnboundedSender;
use windows::core::{Interface, HSTRING};
use windows::Foundation::{TimeSpan, TypedEventHandler};
use windows::Media::Control::{
    GlobalSystemMediaTransportControlsSession as Session,
    GlobalSystemMediaTransportControlsSessionManager as Manager,
    GlobalSystemMediaTransportControlsSessionPlaybackStatus as PlaybackStatus,
    MediaPropertiesChangedEventArgs, PlaybackInfoChangedEventArgs, SessionsChangedEventArgs,
    TimelinePropertiesChangedEventArgs,
};
use windows::Storage::Streams::{DataReader, IInputStream, IRandomAccessStreamReference};
use windows::Win32::System::WinRT::{RoInitialize, RoUninitialize, RO_INIT_MULTITHREADED};

enum Msg {
    Sessions,
}

/// Event-driven SMTC watcher. One WinRT subscription per interesting event, one
/// re-subscription when Apple Music opens or closes. No timers, no polling.
pub fn run(tx: UnboundedSender<MediaEvent>) {
    unsafe {
        let _ = RoInitialize(RO_INIT_MULTITHREADED);
    }

    let manager = match request_manager() {
        Some(m) => m,
        None => {
            log::warn!("SMTC manager unavailable; Apple Music detection disabled");
            let _ = tx.send(MediaEvent::Unavailable);
            return;
        }
    };

    let (msg_tx, msg_rx) = channel::<Msg>();
    let sessions_token = manager
        .SessionsChanged(
            &TypedEventHandler::<Manager, SessionsChangedEventArgs>::new({
                let msg_tx = msg_tx.clone();
                move |_, _| {
                    let _ = msg_tx.send(Msg::Sessions);
                    Ok(())
                }
            }),
        )
        .ok();

    let mut sub: Option<Sub> = None;
    let art_cache = ArtCache::default();
    resync(&manager, &mut sub, &tx, &art_cache);

    while let Ok(Msg::Sessions) = msg_rx.recv() {
        resync(&manager, &mut sub, &tx, &art_cache);
    }

    if let Some(token) = sessions_token {
        let _ = manager.RemoveSessionsChanged(token);
    }
    unsafe { RoUninitialize() };
}

fn request_manager() -> Option<Manager> {
    let m = Manager::RequestAsync().ok()?.get().ok()?;
    Some(m)
}

struct Sub {
    session: Session,
    tokens: [i64; 3],
}

impl Drop for Sub {
    fn drop(&mut self) {
        let _ = self.session.RemoveMediaPropertiesChanged(self.tokens[0]);
        let _ = self.session.RemovePlaybackInfoChanged(self.tokens[1]);
        let _ = self.session.RemoveTimelinePropertiesChanged(self.tokens[2]);
    }
}

fn resync(
    manager: &Manager,
    sub: &mut Option<Sub>,
    tx: &UnboundedSender<MediaEvent>,
    art: &ArtCache,
) {
    let target = find_target(manager);
    let same = match (sub.as_ref(), target.as_ref()) {
        (Some(current), Some(next)) => aumid(&current.session) == aumid(next),
        (None, None) => true,
        _ => false,
    };

    if !same {
        *sub = None; // Drop unsubscribes.
        if let Some(session) = target {
            *sub = subscribe(&session, tx, art);
        }
    }

    let snapshot = sub
        .as_ref()
        .and_then(|s| read_session(&s.session, art, false));
    let _ = tx.send(MediaEvent::Snapshot(snapshot));
}

fn find_target(manager: &Manager) -> Option<Session> {
    let sessions = manager.GetSessions().ok()?;
    let len = sessions.Size().ok()?;
    for i in 0..len {
        let session = sessions.GetAt(i).ok()?;
        if is_target_app(&aumid(&session)) {
            return Some(session);
        }
    }
    None
}

fn subscribe(session: &Session, tx: &UnboundedSender<MediaEvent>, art: &ArtCache) -> Option<Sub> {
    // Each event needs its own delegate because the argument types differ.
    let props = TypedEventHandler::<Session, MediaPropertiesChangedEventArgs>::new({
        let tx = tx.clone();
        let session = session.clone();
        let art = art.clone();
        move |_, _| {
            let _ = tx.send(MediaEvent::Snapshot(read_session(&session, &art, true)));
            Ok(())
        }
    });
    let playback = TypedEventHandler::<Session, PlaybackInfoChangedEventArgs>::new({
        let tx = tx.clone();
        let session = session.clone();
        let art = art.clone();
        move |_, _| {
            let _ = tx.send(MediaEvent::Snapshot(read_session(&session, &art, false)));
            Ok(())
        }
    });
    let timeline = TypedEventHandler::<Session, TimelinePropertiesChangedEventArgs>::new({
        let tx = tx.clone();
        let session = session.clone();
        let art = art.clone();
        move |_, _| {
            let _ = tx.send(MediaEvent::Snapshot(read_session(&session, &art, false)));
            Ok(())
        }
    });

    let a = session.MediaPropertiesChanged(&props).ok()?;
    let b = session.PlaybackInfoChanged(&playback).ok()?;
    let c = session.TimelinePropertiesChanged(&timeline).ok()?;
    Some(Sub {
        session: session.clone(),
        tokens: [a, b, c],
    })
}

fn aumid(session: &Session) -> String {
    session
        .SourceAppUserModelId()
        .map(|h| h.to_string_lossy())
        .unwrap_or_default()
}

/// Thumbnail cache. SMTC fires on every position tick; re-reading and
/// base64-encoding the artwork each time is what froze the UI. Only re-read
/// when the track id changes.
#[derive(Clone, Default)]
struct ArtCache {
    state: Arc<Mutex<ArtState>>,
}

#[derive(Default)]
struct ArtState {
    id: String,
    art: Option<String>,
    retries: u8,
}

impl ArtCache {
    /// Re-read when the track changes, when the caller knows media properties
    /// changed, or when the last read came back empty. A plain track id is not
    /// enough: Apple Music can publish the new title before the new thumbnail.
    fn get(&self, id: &str, force: bool, load: impl FnOnce() -> Option<String>) -> Option<String> {
        let mut state = self.state.lock().unwrap();
        if force || state.id != id {
            state.id = id.to_string();
            state.art = load();
            // shortcut: two retries cover the late thumbnail; use a timed
            // retry if Apple Music ever needs longer.
            state.retries = if force { 2 } else { 0 };
        } else if state.art.is_none() || state.retries > 0 {
            state.retries = state.retries.saturating_sub(1);
            state.art = load();
        }
        state.art.clone()
    }
}

fn read_session(session: &Session, art: &ArtCache, force_art: bool) -> Option<Track> {
    let app_id = aumid(session);
    if !is_target_app(&app_id) {
        return None;
    }

    let playback = session.GetPlaybackInfo().ok()?.PlaybackStatus().ok()?;
    let playing = playback == PlaybackStatus::Playing;

    let props = session.TryGetMediaPropertiesAsync().ok()?.get().ok()?;
    let title = clean_metadata(&text(props.Title()));
    if title.trim().is_empty() {
        return None;
    }

    let artist = opt_text(props.Artist()).map(|value| clean_metadata(&value));
    let album = opt_text(props.AlbumTitle()).map(|value| clean_metadata(&value));
    let (artist, album) = split_artist_album(artist, album);
    let (position_ms, duration_ms) = timeline(session);
    let id = track_id(&app_id, &title, artist.as_deref(), album.as_deref());
    let art_url = art.get(&id, force_art, || {
        props
            .Thumbnail()
            .ok()
            .and_then(read_thumbnail)
            .map(art_data_url)
    });

    Some(Track {
        id,
        app_id,
        title,
        artist,
        album,
        art: art_url,
        duration_ms,
        position_ms,
        playing,
        position_at: now_ms(),
    })
}

fn timeline(session: &Session) -> (u64, Option<u64>) {
    let Ok(tl) = session.GetTimelineProperties() else {
        return (0, None);
    };
    let start = tl.StartTime().map(span_ms).unwrap_or(0);
    let position = tl.Position().map(span_ms).unwrap_or(0);
    let end = tl.EndTime().map(span_ms).unwrap_or(0);
    let duration = if end > start { Some(end - start) } else { None };
    (position.saturating_sub(start), duration)
}

fn span_ms(span: TimeSpan) -> u64 {
    (span.Duration.max(0) as u64) / 10_000
}

fn text(value: windows::core::Result<HSTRING>) -> String {
    value
        .map(|h| h.to_string_lossy().trim().to_string())
        .unwrap_or_default()
}

fn opt_text(value: windows::core::Result<HSTRING>) -> Option<String> {
    let text = text(value);
    (!text.is_empty()).then_some(text)
}

/// Apple Music often leaves `AlbumTitle` empty and reports `Artist` as
/// "Artist - Album". Split that so artwork matching and the dashboard see the
/// real fields.
fn split_artist_album(
    artist: Option<String>,
    album: Option<String>,
) -> (Option<String>, Option<String>) {
    match (artist, album) {
        (Some(artist), None) => match artist.split_once(" - ") {
            Some((a, b)) if !a.trim().is_empty() && !b.trim().is_empty() => {
                (Some(a.trim().to_string()), Some(b.trim().to_string()))
            }
            _ => (Some(artist), None),
        },
        other => other,
    }
}

fn read_thumbnail(reference: IRandomAccessStreamReference) -> Option<Vec<u8>> {
    let stream = reference.OpenReadAsync().ok()?.get().ok()?;
    let size = stream.Size().ok()?;
    // Guard against a surprise multi-MB thumbnail: artwork is UI candy.
    if size == 0 || size > 8_000_000 {
        return None;
    }
    let input: IInputStream = stream.cast().ok()?;
    let reader = DataReader::CreateDataReader(&input).ok()?;
    reader.LoadAsync(size as u32).ok()?.get().ok()?;
    let mut bytes = vec![0u8; size as usize];
    reader.ReadBytes(&mut bytes).ok()?;
    Some(bytes)
}

#[cfg(test)]
mod tests {
    use super::{split_artist_album, ArtCache};

    #[test]
    fn splits_artist_and_album_when_album_is_missing() {
        assert_eq!(
            split_artist_album(Some("Ed Sheeran - x (Deluxe Edition)".into()), None),
            (Some("Ed Sheeran".into()), Some("x (Deluxe Edition)".into()))
        );
        assert_eq!(
            split_artist_album(Some("Artist".into()), Some("Album".into())),
            (Some("Artist".into()), Some("Album".into()))
        );
        assert_eq!(
            split_artist_album(Some("No Separator".into()), None),
            (Some("No Separator".into()), None)
        );
    }

    #[test]
    fn art_cache_refreshes_when_forced() {
        let cache = ArtCache::default();
        let mut calls = 0;

        assert_eq!(
            cache.get("a", false, || {
                calls += 1;
                Some("one".into())
            }),
            Some("one".into())
        );
        assert_eq!(
            cache.get("a", false, || {
                calls += 1;
                Some("two".into())
            }),
            Some("one".into())
        );
        assert_eq!(
            cache.get("a", true, || {
                calls += 1;
                Some("two".into())
            }),
            Some("two".into())
        );
        assert_eq!(calls, 2);
    }

    #[test]
    fn art_cache_retries_missing_art() {
        let cache = ArtCache::default();
        assert_eq!(cache.get("b", false, || None), None);
        assert_eq!(
            cache.get("b", false, || Some("late".into())),
            Some("late".into())
        );
    }

    #[test]
    fn art_cache_retries_after_forced_read() {
        let cache = ArtCache::default();
        let mut calls = 0;
        assert_eq!(
            cache.get("c", true, || {
                calls += 1;
                Some("old".into())
            }),
            Some("old".into())
        );
        assert_eq!(
            cache.get("c", false, || {
                calls += 1;
                Some("new".into())
            }),
            Some("new".into())
        );
        assert_eq!(calls, 2);
    }
}
