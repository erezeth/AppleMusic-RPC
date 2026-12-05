use super::{client_id_configured, Activity, DiscordState, PresenceCommand};
use discord_rich_presence::activity::{Activity as RpcActivity, ActivityType, Assets, Timestamps};
use discord_rich_presence::{DiscordIpc, DiscordIpcClient};
use serde_json::{json, Value};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::mpsc::error::TryRecvError;
use tokio::sync::mpsc::{UnboundedReceiver, UnboundedSender};

const CLIENT_ID: &str = super::DISCORD_CLIENT_ID;
const WEBSITE_URL: &str = "https://erezeth.github.io/KyoPresence/";
// shortcut: this pins the current app icon hash; refresh it if the icon
// changes in the Developer Portal.
const APP_ICON_URL: &str =
    "https://cdn.discordapp.com/app-icons/1577281476217675850/e531e87b23b049b7c216401841102654.png";

/// Owns the Discord named-pipe connection on its own thread: the crate is
/// blocking, and a dedicated thread makes "reconnect" a plain loop.
pub fn spawn(
    rx: UnboundedReceiver<PresenceCommand>,
    retry: Arc<AtomicBool>,
    status: UnboundedSender<DiscordState>,
) -> std::thread::JoinHandle<()> {
    std::thread::Builder::new()
        .name("discord-ipc".into())
        .spawn(move || run(rx, retry, status))
        .expect("failed to spawn Discord thread")
}

fn run(
    mut rx: UnboundedReceiver<PresenceCommand>,
    retry: Arc<AtomicBool>,
    status: UnboundedSender<DiscordState>,
) {
    if !client_id_configured() {
        let _ = status.send(DiscordState::NotConfigured);
        // Still drain the channel so the engine never blocks on a full queue.
        while rx.blocking_recv().is_some() {}
        return;
    }

    let mut desired: Option<Activity> = None;
    let mut sent: Option<Activity> = None;
    let mut client: Option<DiscordIpcClient> = None;
    let mut attempt: u32 = 0;

    loop {
        match rx.try_recv() {
            Ok(cmd) => apply(&mut desired, cmd),
            Err(TryRecvError::Empty) => {}
            Err(TryRecvError::Disconnected) => break,
        }

        if client.is_none() {
            // Auto-reconnect off: after a failure, only a new command retries.
            if attempt > 0 && !retry.load(Ordering::Relaxed) {
                match rx.blocking_recv() {
                    Some(cmd) => apply(&mut desired, cmd),
                    None => break,
                }
            }
            let _ = status.send(DiscordState::Connecting);
            match connect() {
                Ok(c) => {
                    client = Some(c);
                    attempt = 0;
                    sent = None; // Force one flush on the fresh connection.
                    let _ = status.send(DiscordState::Connected);
                    log::info!("Discord IPC connected");
                }
                Err(err) => {
                    attempt = attempt.saturating_add(1);
                    let _ = status.send(DiscordState::Error(err.clone()));
                    log::warn!("Discord IPC connect failed: {err}");
                    std::thread::sleep(retry_delay(attempt));
                    continue;
                }
            }
        }

        if desired != sent {
            let c = client.as_mut().expect("client checked above");
            let result = match &desired {
                Some(activity) => send_activity(c, activity),
                None => c.clear_activity(),
            };
            match result {
                Ok(()) => sent = desired.clone(),
                Err(err) => {
                    let _ = status.send(DiscordState::Error(err.to_string()));
                    log::warn!("Discord IPC update failed: {err}");
                    client = None; // Reconnect path above handles it.
                    continue;
                }
            }
        }

        match rx.blocking_recv() {
            Some(cmd) => apply(&mut desired, cmd),
            None => {
                if let Some(mut c) = client.take() {
                    let _ = c.close();
                }
                break;
            }
        }
    }
}

fn apply(desired: &mut Option<Activity>, cmd: PresenceCommand) {
    match cmd {
        PresenceCommand::Set(activity) => *desired = Some(activity),
        PresenceCommand::Clear => *desired = None,
    }
}

fn connect() -> Result<DiscordIpcClient, String> {
    let mut client = DiscordIpcClient::new(CLIENT_ID).map_err(|e| e.to_string())?;
    client.connect().map_err(|e| e.to_string())?;
    Ok(client)
}

fn to_rpc(a: &Activity) -> RpcActivity<'_> {
    let mut assets = Assets::new().large_image(a.art_url.as_deref().unwrap_or(APP_ICON_URL));
    if let Some(text) = a.large_text.as_deref() {
        assets = assets.large_text(text);
    }
    let mut rpc = RpcActivity::new()
        .activity_type(ActivityType::Listening)
        .details(a.details.as_str())
        .state(a.state.as_str())
        .assets(assets);
    if let (Some(start), Some(end)) = (a.start_ms, a.end_ms) {
        rpc = rpc.timestamps(Timestamps::new().start(start as i64).end(end as i64));
    }
    rpc
}

/// `discord-rich-presence` 0.2.5 has no `assets.large_url`, so the extra field
/// is merged into the serialized activity before sending.
fn activity_json(a: &Activity) -> Value {
    let mut payload = serde_json::to_value(to_rpc(a)).unwrap_or_default();
    // Header "Listening to <name>": name is the Discord app name (Apple Music
    // in the Developer Portal). The library cannot send this field.
    payload["status_display_type"] = json!(0);
    if let Some(assets) = payload.get_mut("assets").and_then(Value::as_object_mut) {
        assets.insert("large_url".to_string(), json!(WEBSITE_URL));
    }
    payload
}

fn send_activity(
    client: &mut DiscordIpcClient,
    activity: &Activity,
) -> Result<(), Box<dyn std::error::Error>> {
    client.send(
        json!({
            "cmd": "SET_ACTIVITY",
            "args": {
                "pid": std::process::id(),
                "activity": activity_json(activity),
            },
            "nonce": std::process::id().to_string(),
        }),
        1,
    )
}

/// 5s, 10s, 20s, then 30s forever. Discord's IPC is local; fast early retries
/// catch a restart, the cap keeps an idle app quiet.
pub fn retry_delay(attempt: u32) -> Duration {
    Duration::from_secs((5u64 << attempt.min(3)).min(30))
}

#[cfg(test)]
mod tests {
    use super::{activity_json, retry_delay, Activity, APP_ICON_URL, WEBSITE_URL};
    use std::time::Duration;

    #[test]
    fn backoff_grows_then_caps() {
        assert_eq!(retry_delay(0), Duration::from_secs(5));
        assert_eq!(retry_delay(1), Duration::from_secs(10));
        assert_eq!(retry_delay(2), Duration::from_secs(20));
        assert_eq!(retry_delay(3), Duration::from_secs(30));
        assert_eq!(retry_delay(50), Duration::from_secs(30));
    }

    #[test]
    fn missing_artwork_falls_back_to_clickable_app_icon() {
        let a = Activity {
            details: "Song".into(),
            state: "Artist".into(),
            start_ms: None,
            end_ms: None,
            art_url: None,
            large_text: Some("Album".into()),
        };
        let p = activity_json(&a);
        assert_eq!(p["status_display_type"], 0);
        assert_eq!(p["details"], "Song");
        assert_eq!(p["state"], "Artist");
        assert_eq!(p["assets"]["large_image"], APP_ICON_URL);
        assert_eq!(p["assets"]["large_url"], WEBSITE_URL);
        assert_eq!(p["assets"]["large_text"], "Album");
        assert!(p.get("buttons").is_none());
    }

    #[test]
    fn artwork_links_to_the_project_site_and_carries_the_album() {
        let a = Activity {
            details: "Song".into(),
            state: "Artist".into(),
            start_ms: None,
            end_ms: None,
            art_url: Some("https://x/600x600bb.jpg".into()),
            large_text: Some("Album".into()),
        };
        let p = activity_json(&a);
        assert_eq!(p["assets"]["large_image"], "https://x/600x600bb.jpg");
        assert_eq!(p["assets"]["large_url"], WEBSITE_URL);
        assert_eq!(p["assets"]["large_text"], "Album");
        assert!(p.get("buttons").is_none());
    }

    #[test]
    fn no_large_text_when_album_is_hidden() {
        let a = Activity {
            details: "Song".into(),
            state: "Artist".into(),
            start_ms: None,
            end_ms: None,
            art_url: None,
            large_text: None,
        };
        let p = activity_json(&a);
        assert!(p["assets"].get("large_text").is_none());
    }
}
