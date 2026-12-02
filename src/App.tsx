import { listen } from "@tauri-apps/api/event";
import { useEffect, useState } from "react";
import { useAppState } from "./hooks/useAppState";
import { Dashboard } from "./pages/Dashboard";
import { Settings } from "./pages/Settings";

type Page = "dashboard" | "settings";

const pages: { id: Page; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "settings", label: "Settings" },
];

export default function App() {
  const { snapshot, now, error, updateConfig } = useAppState();
  const [page, setPage] = useState<Page>("dashboard");

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    listen<string>("navigate", (event) => {
      if (event.payload === "settings") setPage("settings");
    }).then((fn) => (unlisten = fn));
    return () => unlisten?.();
  }, []);

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col px-6 py-7">
      <header className="flex items-center justify-between gap-4 border-b border-edge pb-4">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-ink">Apple Music RPC</h1>
          <p className="mt-0.5 text-xs text-muted">Discord listening activity</p>
        </div>
        <nav aria-label="Primary" className="flex items-center gap-1">
          {pages.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={page === item.id ? "page" : undefined}
              onClick={() => setPage(item.id)}
              className={`inline-flex h-11 items-center rounded-lg px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                page === item.id ? "bg-white/5 text-ink" : "text-muted hover:text-ink"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mt-7 flex-1">
        {error && (
          <p role="alert" className="mb-5 rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {error}
          </p>
        )}
        {!snapshot ? (
          <p className="py-20 text-center text-sm text-muted">Loading…</p>
        ) : page === "dashboard" ? (
          <Dashboard
            snapshot={snapshot}
            now={now}
            updateConfig={updateConfig}
            onOpenSettings={() => setPage("settings")}
          />
        ) : (
          <Settings snapshot={snapshot} updateConfig={updateConfig} />
        )}
      </main>
    </div>
  );
}
