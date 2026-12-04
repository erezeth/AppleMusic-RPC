use crate::media::{clean_metadata, Track};
use serde_json::Value;
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use windows::core::HSTRING;
use windows::Foundation::Uri;
use windows::Web::Http::HttpClient;
use windows::Win32::System::WinRT::{RoInitialize, RoUninitialize, RO_INIT_MULTITHREADED};

const CACHE_LIMIT: usize = 256;

/// Looks up a public album-art URL from the iTunes catalog. One lookup at a
/// time; the existing 3s presence tick picks up the cached result.
#[derive(Default)]
pub struct ArtworkResolver {
    cache: Mutex<HashMap<String, Option<String>>>,
    busy: AtomicBool,
}

impl ArtworkResolver {
    pub fn lookup(self: &Arc<Self>, track: &Track) -> Option<String> {
        let key = cache_key(track);
        if let Some(hit) = self.cache.lock().unwrap().get(&key) {
            return hit.clone();
        }
        if self.busy.swap(true, Ordering::SeqCst) {
            return None;
        }

        let this = self.clone();
        let track = track.clone();
        let spawned = std::thread::Builder::new()
            .name("artwork".into())
            .spawn(move || {
                unsafe {
                    let _ = RoInitialize(RO_INIT_MULTITHREADED);
                }
                let url = fetch(&track);
                this.store(key, url);
                this.busy.store(false, Ordering::SeqCst);
                unsafe {
                    RoUninitialize();
                }
            });
        if spawned.is_err() {
            self.busy.store(false, Ordering::SeqCst);
        }
        None
    }

    fn store(&self, key: String, url: Option<String>) {
        let mut cache = self.cache.lock().unwrap();
        // shortcut: clearing at 256 loses old lookups; use an LRU if sessions
        // routinely span more albums than this.
        if cache.len() >= CACHE_LIMIT {
            cache.clear();
        }
        cache.insert(key, url);
    }
}

fn cache_key(track: &Track) -> String {
    let artist = track.artist.as_deref().unwrap_or("");
    let album = track.album.as_deref().unwrap_or("");
    if artist.is_empty() && album.is_empty() {
        track.title.clone()
    } else {
        format!("{artist}\u{1f}{album}")
    }
}

fn fetch(track: &Track) -> Option<String> {
    let term = [
        Some(track.title.as_str()),
        track.artist.as_deref(),
        track.album.as_deref(),
    ]
    .into_iter()
    .flatten()
    .collect::<Vec<_>>()
    .join(" ");
    let term = Uri::EscapeComponent(&HSTRING::from(term)).ok()?.to_string();
    let client = HttpClient::new().ok()?;

    for country in ["ID", "US"] {
        let url = format!(
            "https://itunes.apple.com/search?term={term}&media=music&entity=song&limit=5&country={country}"
        );
        let uri = Uri::CreateUri(&HSTRING::from(url)).ok()?;
        let Ok(body) = client.GetStringAsync(&uri).and_then(|op| op.get()) else {
            continue;
        };
        let Ok(json) = serde_json::from_str::<Value>(&body.to_string()) else {
            continue;
        };
        if let Some(found) = pick_artwork(&json, track) {
            return Some(found);
        }
    }
    None
}

fn pick_artwork(json: &Value, track: &Track) -> Option<String> {
    let results = json.get("results")?.as_array()?;
    let title = normalize(&track.title);
    let artist = track.artist.as_deref().map(normalize);
    let album = track.album.as_deref().map(normalize);
    let no_meta = artist.is_none() && album.is_none();

    for item in results {
        let Some(track_name) = item.get("trackName").and_then(Value::as_str) else {
            continue;
        };
        if normalize(track_name) != title {
            continue;
        }
        let artist_match = artist.as_deref().is_some_and(|a| {
            item.get("artistName")
                .and_then(Value::as_str)
                .is_some_and(|v| normalize(v) == a)
        });
        let album_match = album.as_deref().is_some_and(|a| {
            item.get("collectionName")
                .and_then(Value::as_str)
                .is_some_and(|v| normalize(v) == a)
        });
        if !no_meta && !artist_match && !album_match {
            continue;
        }
        let Some(art) = item.get("artworkUrl100").and_then(Value::as_str) else {
            continue;
        };
        return Some(art.replace("100x100bb", "600x600bb"));
    }
    None
}

fn normalize(s: &str) -> String {
    clean_metadata(s).trim().to_lowercase()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn track() -> Track {
        Track {
            id: "id".into(),
            app_id: "AppleInc.AppleMusicWin_test!App".into(),
            title: "Song".into(),
            artist: Some("Artist".into()),
            album: Some("Album".into()),
            art: None,
            duration_ms: Some(200_000),
            position_ms: 1_000,
            playing: true,
            position_at: 0,
        }
    }

    #[test]
    fn picks_matching_track_and_upgrades_artwork() {
        let json = json!({"results": [
            {"trackName": "Other", "artistName": "Artist", "collectionName": "Album", "artworkUrl100": "https://x/100x100bb.jpg"},
            {"trackName": "Song", "artistName": "Artist", "collectionName": "Album", "artworkUrl100": "https://x/100x100bb.jpg"}
        ]});
        assert_eq!(
            pick_artwork(&json, &track()).as_deref(),
            Some("https://x/600x600bb.jpg")
        );
    }

    #[test]
    fn rejects_unrelated_results() {
        let json = json!({"results": [
            {"trackName": "Other", "artistName": "Artist", "collectionName": "Album", "artworkUrl100": "https://x/100x100bb.jpg"}
        ]});
        assert_eq!(pick_artwork(&json, &track()), None);
    }

    #[test]
    fn normalization_ignores_dash_style() {
        assert_eq!(normalize("Album — Deluxe"), normalize("Album - Deluxe"));
    }

    #[test]
    fn cache_key_ignores_title_when_album_exists() {
        let mut t = track();
        let first = cache_key(&t);
        t.title = "Other Song".into();
        assert_eq!(cache_key(&t), first);
    }
}
